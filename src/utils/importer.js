// Statement import: turn the rows of an uploaded sheet into transaction records.
// Pure functions (no React, no Firebase) so they can be tested on their own.

import { fyOf } from '../data/records.js'

// Fields a statement can have, with the header words that usually name them.
export const FIELDS = [
  { key: 'date', label: 'Date', required: true, match: [/^(txn |transaction |tran )?date/, /date/] },
  { key: 'remarks', label: 'Remarks / Description', match: [/remark|narration|description|particular|details/] },
  { key: 'credit', label: 'Amount Credited', match: [/credit|deposit|received|\bcr\b/] },
  { key: 'debit', label: 'Amount Debited', match: [/debit|withdraw|paid|\bdr\b/] },
  { key: 'amount', label: 'Amount (single column)', match: [/^amount$|^amount \(|^txn amount|^transaction amount/] },
  { key: 'type', label: 'Income / Expense', match: [/income.*expense|^type$|transaction type|cr\s*\/\s*dr|dr\s*\/\s*cr/] },
  { key: 'balance', label: 'Balance', match: [/balance/] },
  { key: 'ref', label: 'Reference / UTR', match: [/utr|reference|ref\b|ref\.? ?no|cheque|chq|txn id|transaction id|order id/] },
  { key: 'category', label: 'Category', match: [/category/] },
  { key: 'paymentType', label: 'Payment Type', match: [/payment type|payment mode|mode|channel/] },
]

const norm = (v) => String(v ?? '').trim()
const lower = (v) => norm(v).toLowerCase()

// The header is the first row (of the first 15) that names a date and an amount.
export function findHeaderRow(rows) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const cells = (rows[i] || []).map(lower)
    const hasDate = cells.some((c) => /date/.test(c))
    const hasAmount = cells.some((c) => /credit|debit|amount|deposit|withdraw/.test(c))
    if (hasDate && hasAmount) return i
  }
  return 0
}

// Best guess of which column holds each field. Returns { field: columnIndex | -1 }.
export function guessMapping(headers) {
  const used = new Set()
  const mapping = {}
  const cells = headers.map(lower)
  for (const f of FIELDS) {
    mapping[f.key] = -1
    for (const re of f.match) {
      const idx = cells.findIndex((c, i) => c && !used.has(i) && re.test(c))
      if (idx !== -1) {
        mapping[f.key] = idx
        used.add(idx)
        break
      }
    }
  }
  // A real credit/debit pair makes a single "amount" column unnecessary.
  if (mapping.credit !== -1 || mapping.debit !== -1) mapping.amount = -1
  return mapping
}

const pad = (n) => String(n).padStart(2, '0')
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 }

function validDate(y, m, d) {
  if (!(y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return false
  const dt = new Date(y, m - 1, d)
  return dt.getMonth() === m - 1 && dt.getDate() === d
}

// Indian statements write dates day first. Returns { date: 'YYYY-MM-DD', time: 'HH:MM:SS' } or null.
export function parseDate(v) {
  if (v == null || v === '') return null
  if (v instanceof Date && !isNaN(v)) {
    return {
      date: `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`,
      time: `${pad(v.getHours())}:${pad(v.getMinutes())}:${pad(v.getSeconds())}`,
    }
  }
  if (typeof v === 'number') {
    // Excel serial date (days since 1899-12-30)
    if (v < 20000 || v > 80000) return null
    const ms = Math.round((v - 25569) * 86400 * 1000)
    const d = new Date(ms)
    return {
      date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
      time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`,
    }
  }
  const s = norm(v)
  const timeM = s.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i)
  let time = '00:00:00'
  if (timeM) {
    let h = Number(timeM[1])
    const ap = (timeM[4] || '').toLowerCase()
    if (ap === 'pm' && h < 12) h += 12
    if (ap === 'am' && h === 12) h = 0
    time = `${pad(h)}:${timeM[2]}:${timeM[3] || '00'}`
  }
  let y, m, d
  let mm
  if ((mm = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) {
    ;[y, m, d] = [Number(mm[1]), Number(mm[2]), Number(mm[3])]
  } else if ((mm = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) {
    ;[d, m, y] = [Number(mm[1]), Number(mm[2]), Number(mm[3])]
  } else if ((mm = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3,4})[a-z]*[-/ ,]+(\d{2,4})/))) {
    ;[d, m, y] = [Number(mm[1]), MONTHS[mm[2].toLowerCase()], Number(mm[3])]
  } else {
    return null
  }
  if (y < 100) y += 2000
  if (!validDate(y, m, d)) return null
  return { date: `${y}-${pad(m)}-${pad(d)}`, time }
}

// "₹1,23,456.50", "1234.5 Cr", "(500)" -> number; blank -> 0; junk -> NaN
export function parseAmount(v) {
  if (v == null || v === '') return 0
  if (typeof v === 'number') return Math.round(v * 100) / 100
  let s = norm(v)
  if (!s || s === '-' || s === '–') return 0
  const negative = /^\(.*\)$/.test(s) || /^-/.test(s)
  s = s.replace(/[₹,\s]|rs\.?|inr|cr|dr|\(|\)|^-/gi, '')
  if (!s) return 0
  const n = Number(s)
  if (Number.isNaN(n)) return NaN
  return Math.round((negative ? -n : n) * 100) / 100
}

function detectPaymentType(text, fallback) {
  const t = lower(text)
  if (/paytm/.test(t)) return 'Paytm'
  if (/\bupi\b/.test(t)) return 'UPI'
  if (/bank|neft|rtgs|imps|cash|cheque|other/.test(t)) return 'Bank'
  return fallback
}

function detectType(text) {
  const t = lower(text)
  if (!t) return null
  if (/transfer|settle/.test(t)) return 'Transfer'
  if (/income|credit|^cr$|receipt|deposit/.test(t)) return 'Income'
  if (/expense|debit|^dr$|payment|withdraw/.test(t)) return 'Expense'
  return null
}

const DEFAULT_CATEGORY = { Income: 'Sales', Expense: 'Others', Transfer: 'Settlement' }

// Duplicate fingerprint: same day, time, amounts and reference/remarks.
export function dupKey(r) {
  return [r.date, r.time || '', r.credit.toFixed(2), r.debit.toFixed(2), lower(r.ref || r.remarks)].join('|')
}

/**
 * Turn sheet rows into records.
 * @param rows        array of arrays (the sheet, header row included)
 * @param headerIndex index of the header row
 * @param mapping     { field: columnIndex | -1 }
 * @param options     { source: 'Bank' | 'Paytm', existingKeys: Set<string> }
 * @returns { rows: [{ line, status: 'new'|'duplicate'|'error', reason, record }] }
 */
export function buildRecords(rows, headerIndex, mapping, { source = 'Bank', existingKeys = new Set() } = {}) {
  const cell = (row, key) => (mapping[key] >= 0 ? row[mapping[key]] : undefined)
  const seen = new Set()
  const out = []

  for (let i = headerIndex + 1; i < rows.length; i++) {
    const row = rows[i] || []
    if (!row.some((c) => norm(c) !== '')) continue // blank line
    const line = i + 1 // spreadsheet row number

    const when = parseDate(cell(row, 'date'))
    let credit = parseAmount(cell(row, 'credit'))
    let debit = parseAmount(cell(row, 'debit'))
    const single = parseAmount(cell(row, 'amount'))
    const typeText = cell(row, 'type')
    let type = detectType(typeText)

    if (mapping.amount >= 0 && !credit && !debit && single) {
      // One amount column: sign or the type column says which way it went.
      const t = type || (single < 0 ? 'Expense' : 'Income')
      if (t === 'Expense') debit = Math.abs(single)
      else credit = Math.abs(single)
    }
    if (credit < 0) { debit = debit || -credit; credit = 0 }
    if (debit < 0) { credit = credit || -debit; debit = 0 }

    const balanceRaw = cell(row, 'balance')
    const balance = norm(balanceRaw) === '' ? null : parseAmount(balanceRaw)

    let reason = ''
    if (!when) reason = cell(row, 'date') ? `Date "${norm(cell(row, 'date'))}" not understood` : 'No date'
    else if (Number.isNaN(credit) || Number.isNaN(debit)) reason = 'Amount is not a number'
    else if (!credit && !debit) reason = 'No amount'
    if (reason) {
      out.push({ line, status: 'error', reason, record: null })
      continue
    }

    if (!type) type = credit > 0 ? 'Income' : 'Expense'
    const remarks = norm(cell(row, 'remarks'))
    const record = {
      date: when.date,
      time: when.time,
      fy: fyOf(new Date(`${when.date}T12:00:00`)),
      paymentType: detectPaymentType(cell(row, 'paymentType'), source),
      remarks,
      category: norm(cell(row, 'category')) || DEFAULT_CATEGORY[type],
      type,
      credit,
      debit,
      balance: Number.isNaN(balance) ? null : balance,
      ref: norm(cell(row, 'ref')),
      sourceRow: line,
    }
    const key = dupKey(record)
    if (existingKeys.has(key) || seen.has(key)) {
      out.push({ line, status: 'duplicate', reason: existingKeys.has(key) ? 'Already imported' : 'Repeated in this file', record })
      continue
    }
    seen.add(key)
    out.push({ line, status: 'new', reason: '', record })
  }
  return { rows: out }
}

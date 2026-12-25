// Transaction records of the signed-in user.
// Loaded from Firestore by src/data/store.jsx (setRecords). A fresh account is
// empty, so every total, chart and table shows 0 until statements are imported.
//
// Record shape:
// { id, date: 'YYYY-MM-DD', time: 'HH:MM:SS', fy: '2026-27', paymentType: 'Paytm'|'UPI'|'Bank',
//   remarks, category, type: 'Income'|'Expense'|'Transfer',
//   credit, debit, balance (bank balance or null), ref, batchId, sourceRow }

// Kept sorted by date and time. Other modules read this live binding.
export let RECORDS = []

export function setRecords(list) {
  RECORDS = [...list].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.time || '').localeCompare(b.time || '') ||
      (a.sourceRow || 0) - (b.sourceRow || 0),
  )
}

export const PAYMENT_TYPE_LABEL = {
  Paytm: 'Paytm Business',
  UPI: 'UPI',
  Bank: 'Others (Bank)',
}

const pad = (n) => String(n).padStart(2, '0')
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const fyLabel = (startYear) => `${startYear}-${pad((startYear + 1) % 100)}`

// Indian financial year (April–March) that a date falls in.
export function fyOf(date = new Date()) {
  const y = date.getFullYear()
  return fyLabel(date.getMonth() >= 3 ? y : y - 1)
}

// First financial year offered in the year lists (FY 2022-23).
export const FIRST_FY_START = 2022

// Every FY from 2022-23 up to the current one, oldest first. Worked out from
// today's date, so each new FY appears by itself on 1 April.
export const DEFAULT_FY = fyOf()
export function financialYears() {
  const current = Number(DEFAULT_FY.slice(0, 4))
  const set = new Set()
  for (let y = FIRST_FY_START; y <= current; y++) set.add(fyLabel(y))
  RECORDS.forEach((r) => set.add(r.fy)) // older imported records still get their year
  return [...set].sort()
}

// "2022-23" -> "2022 - 2023"; "all" -> "All"
export function fyDisplay(fy) {
  if (fy === 'all') return 'All'
  const y = Number(fy.slice(0, 4))
  return `${y} - ${y + 1}`
}

// The FY to open pages on: the newest FY with records, else the current FY.
export function latestDataFy() {
  return RECORDS.length ? RECORDS[RECORDS.length - 1].fy : DEFAULT_FY
}

export function fyBounds(fy) {
  if (fy === 'all') {
    const years = financialYears()
    const first = years[0]
    const last = years[years.length - 1]
    return { from: fyBounds(first).from, to: fyBounds(last).to }
  }
  const y = Number(fy.slice(0, 4))
  return { from: `${y}-04-01`, to: `${y + 1}-03-31` }
}

// Financial-year months in order (Apr → Mar), with labels.
export function fyMonths(fy) {
  const y = Number(fy.slice(0, 4))
  return Array.from({ length: 12 }, (_, i) => {
    const m = ((3 + i) % 12) + 1
    const year = m >= 4 ? y : y + 1
    return { key: `${year}-${pad(m)}`, short: MONTHS[m - 1], label: `${MONTHS[m - 1]} ${year}`, year }
  })
}

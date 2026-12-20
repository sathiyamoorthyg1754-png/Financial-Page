// Transaction records store.
// A fresh account starts empty: every total, chart and table shows 0 until
// bank / Paytm statements are imported. When the backend is built, load the
// approved records from it into RECORDS (same shape as below).
//
// Record shape:
// { id, date: 'YYYY-MM-DD', fy: '2026-27', paymentType: 'Paytm'|'UPI'|'Bank',
//   remarks, category, type: 'Income'|'Expense'|'Transfer',
//   credit, debit, balance (bank balance or null), ref }

export const RECORDS = []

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
export const FINANCIAL_YEARS = (() => {
  const current = Number(DEFAULT_FY.slice(0, 4))
  const set = new Set()
  for (let y = FIRST_FY_START; y <= current; y++) set.add(fyLabel(y))
  RECORDS.forEach((r) => set.add(r.fy)) // older records still get their year
  return [...set].sort()
})()

// "2022-23" -> "2022 - 2023"; "all" -> "All"
export function fyDisplay(fy) {
  if (fy === 'all') return 'All'
  const y = Number(fy.slice(0, 4))
  return `${y} - ${y + 1}`
}

export function fyBounds(fy) {
  if (fy === 'all') {
    const first = FINANCIAL_YEARS[0]
    const last = FINANCIAL_YEARS[FINANCIAL_YEARS.length - 1]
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

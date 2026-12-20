// Single calculation service used by Dashboard, Statements, Calculator and
// exports, so every screen shows the same totals (BRD 4.7 / AC-11).
//
// Rules applied (BRD section 5):
//  - Revenue = customer Sales only. Paytm -> Bank settlements are "Transfer"
//    and are never counted as a second sale (BR-02, BR-03).
//  - Gateway charges are kept as a separate expense category (BR-06).

import { RECORDS, fyBounds, fyMonths } from '../data/records.js'

export function filterRecords({
  fy,
  month = 'all', // 'all' or 'YYYY-MM'
  paymentType = 'all',
  txType = 'all', // all | Income | Expense
  from,
  to,
  search = '',
} = {}) {
  const b = fy ? fyBounds(fy) : null
  const lo = from || b?.from
  const hi = to || b?.to
  const q = search.trim().toLowerCase()
  return RECORDS.filter((r) => {
    if (lo && r.date < lo) return false
    if (hi && r.date > hi) return false
    if (month !== 'all' && !r.date.startsWith(month)) return false
    if (paymentType !== 'all' && r.paymentType !== paymentType) return false
    if (txType !== 'all' && r.type !== txType) return false
    if (q) {
      const hay = `${r.remarks} ${r.ref} ${r.category} ${r.credit || ''} ${r.debit || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
}

export function summarize(records) {
  let credited = 0
  let debited = 0
  let income = 0
  let transfers = 0
  let revenue = 0
  let expenses = 0
  for (const r of records) {
    credited += r.credit
    debited += r.debit
    if (r.type === 'Income') income += r.credit
    if (r.type === 'Transfer') transfers += r.credit - r.debit
    if (r.category === 'Sales') revenue += r.credit
    if (r.type === 'Expense') expenses += r.debit
  }
  const netProfit = revenue - expenses
  return {
    count: records.length,
    credited,
    debited,
    income, // customer income only, settlements excluded (BR-02)
    transfers, // Paytm -> Bank settlements
    netMovement: income - expenses,
    revenue,
    expenses,
    netProfit,
    margin: revenue ? (netProfit / revenue) * 100 : 0,
  }
}

// Bank balance at the end of the given date (last bank row on/before it).
export function closingBalance(toDate) {
  for (let i = RECORDS.length - 1; i >= 0; i--) {
    const r = RECORDS[i]
    if (r.date <= toDate && r.balance != null) return r.balance
  }
  return 0
}

export function monthlySeries(fy, opts = {}) {
  const records = filterRecords({ fy, ...opts })
  return fyMonths(fy).map((m) => {
    const s = summarize(records.filter((r) => r.date.startsWith(m.key)))
    return { ...m, ...s }
  })
}

export function expenseByCategory(records) {
  const map = new Map()
  for (const r of records) {
    if (r.type !== 'Expense') continue
    map.set(r.category, (map.get(r.category) || 0) + r.debit)
  }
  const total = [...map.values()].reduce((a, b) => a + b, 0)
  return [...map.entries()]
    .map(([name, value]) => ({ name, value, share: total ? (value / total) * 100 : 0 }))
    .sort((a, b) => b.value - a.value)
}

export function previousFy(fy) {
  const y = Number(fy.slice(0, 4)) - 1
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`
}

// ---------------- Calculators (BRD 4.6) ----------------

// Margin-based estimated profit.
export function estimateProfit({ revenue, margin, otherIncome, otherExpenses }) {
  const grossProfit = revenue * (margin / 100)
  const operatingExpenses = revenue - grossProfit
  const netProfit = grossProfit + otherIncome - otherExpenses
  return {
    grossProfit,
    operatingExpenses,
    netProfit,
    netMargin: revenue ? (netProfit / revenue) * 100 : 0,
  }
}

// Next-FY projection from base FY actuals.
export function projectNextFy({ baseRevenue, baseExpenses, revenueGrowth, expenseGrowth, otherExpenses }) {
  const revenue = baseRevenue * (1 + revenueGrowth / 100)
  const expenses = baseExpenses * (1 + expenseGrowth / 100)
  const netProfit = revenue - expenses - otherExpenses
  const baseProfit = baseRevenue - baseExpenses
  return {
    revenue,
    expenses,
    otherExpenses,
    netProfit,
    margin: revenue ? (netProfit / revenue) * 100 : 0,
    profitGrowth: baseProfit ? ((netProfit - baseProfit) / Math.abs(baseProfit)) * 100 : null, // null: no base to compare
  }
}

export function breakEven({ fixedCosts, variablePct, targetProfit }) {
  const contribution = 1 - variablePct / 100
  if (contribution <= 0) return { valid: false, contributionMargin: contribution * 100 }
  return {
    valid: true,
    contributionMargin: contribution * 100,
    breakEvenSales: fixedCosts / contribution,
    salesForTarget: (fixedCosts + targetProfit) / contribution,
  }
}

export function targetSales({ desiredProfit, margin, otherExpenses }) {
  if (margin <= 0) return { valid: false }
  return { valid: true, requiredSales: (desiredProfit + otherExpenses) / (margin / 100) }
}

// Conservative / Base / Growth / Aggressive.
// Expenses grow in the same proportion to revenue as in the projection inputs.
export const SCENARIOS = [
  { key: 'conservative', name: 'Conservative', growth: 5 },
  { key: 'base', name: 'Base Case', growth: 10 },
  { key: 'growth', name: 'Growth', growth: 15 },
  { key: 'aggressive', name: 'Aggressive', growth: 20 },
]

export function scenarioTable({ baseRevenue, baseExpenses, revenueGrowth, expenseGrowth, otherExpenses }) {
  const ratio = revenueGrowth ? expenseGrowth / revenueGrowth : 1
  return SCENARIOS.map((s) => {
    const p = projectNextFy({
      baseRevenue,
      baseExpenses,
      revenueGrowth: s.growth,
      expenseGrowth: s.growth * ratio,
      otherExpenses,
    })
    return { ...s, ...p }
  })
}

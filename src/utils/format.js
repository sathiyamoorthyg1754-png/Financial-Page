const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// ₹ 1,26,50,000
export const rupee = (n) => `₹ ${inr.format(Math.round(n || 0))}`
// 1,26,500.00
export const amount2 = (n) => inr2.format(n || 0)
export const num = (n) => inr.format(Math.round(n || 0))

// ₹ 1.26 Cr / ₹ 86.40 L / ₹ 9,800
export function rupeeShort(n) {
  const v = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (v >= 1e7) return `${sign}₹ ${(v / 1e7).toFixed(2)} Cr`
  if (v >= 1e5) return `${sign}₹ ${(v / 1e5).toFixed(2)} L`
  return `${sign}₹ ${inr.format(Math.round(v))}`
}

export const lakhs = (n) => +(n / 1e5).toFixed(1)

export const pct = (n, d = 1) => `${(n || 0).toFixed(d)}%`

// ISO yyyy-mm-dd -> dd/mm/yyyy (Indian format)
export function dmy(isoDate) {
  if (!isoDate) return ''
  const [y, m, d] = isoDate.split('-')
  return `${d}/${m}/${y}`
}

// ISO yyyy-mm-dd -> "01 Apr 2026" (no day/month mix-ups)
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function dMonY(isoDate) {
  if (!isoDate) return ''
  const [y, m, d] = isoDate.split('-')
  return `${d} ${MON[Number(m) - 1]} ${y}`
}

export function growth(current, previous) {
  if (!previous) return null
  return ((current - previous) / Math.abs(previous)) * 100
}

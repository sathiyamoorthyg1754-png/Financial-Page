// Ember chart colours. SVG attributes can't read CSS variables, so charts
// take their colours from here; the rest of the theme is in index.css.
export const CHART = {
  revenue: ['#fb923c', '#9a3412'],
  expenses: ['#5b4334', '#2a1f18'],
  profit: '#4ade80',
  area: '#fb923c',
  grid: 'rgba(255,240,220,0.07)',
  axis: '#9a8b7e',
  label: '#d6ccc2',
  pie: ['#f97316', '#fdba74', '#4ade80', '#c2410c', '#fbbf24', '#a16207', '#78716c'],
  scenarioRevenue: ['#fb923c', '#9a3412'],
  scenarioProfit: '#4ade80',
  tooltip: { bg: '#1f1813', border: 'rgba(255,240,220,0.12)', text: '#f5efe9' },
  dotFill: '#1a1410',
}

// Shared Recharts styling (grid, axes, tooltip).
export function chartProps(c) {
  return {
    grid: { strokeDasharray: '3 3', vertical: false, stroke: c.grid },
    axis: { tick: { fontSize: 12, fill: c.axis }, axisLine: { stroke: c.grid }, tickLine: false },
    tooltip: {
      contentStyle: {
        background: c.tooltip.bg,
        border: `1px solid ${c.tooltip.border}`,
        borderRadius: 10,
        color: c.tooltip.text,
        boxShadow: '0 8px 24px rgba(0,0,0,.25)',
      },
      labelStyle: { color: c.tooltip.text, fontWeight: 600 },
      itemStyle: { color: c.tooltip.text },
      cursor: { fill: 'rgba(127,127,127,0.08)' },
    },
  }
}

// <defs> with vertical gradients for bars/areas. Use fill="url(#g-revenue)".
export function ChartDefs({ c }) {
  const grad = (id, [top, bottom], o1 = 1, o2 = 1) => (
    <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={top} stopOpacity={o1} />
      <stop offset="100%" stopColor={bottom} stopOpacity={o2} />
    </linearGradient>
  )
  return (
    <defs>
      {grad('g-revenue', c.revenue)}
      {grad('g-expenses', c.expenses)}
      {grad('g-scenario', c.scenarioRevenue)}
      {grad('g-area', [c.area, c.area], 0.4, 0.02)}
    </defs>
  )
}

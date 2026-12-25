import { useMemo, useState } from 'react'
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LabelList,
} from 'recharts'
import {
  Coins, ShoppingCart, TrendingUp, Percent, ChartColumn, Target, ChartNoAxesCombined, Scale, Layers,
  ArrowUp, ArrowDown, RotateCcw, Info, Database,
} from 'lucide-react'
import { financialYears, latestDataFy, fyMonths, fyDisplay } from '../data/records.js'
import { useRecords } from '../data/store.jsx'
import {
  filterRecords, summarize, monthlySeries, estimateProfit, projectNextFy, breakEven, targetSales, scenarioTable,
} from '../utils/finance.js'
import { rupee, pct, num, lakhs } from '../utils/format.js'
import { Card, NumInput, Hint, Segmented } from '../components/ui.jsx'
import { CHART, chartProps, ChartDefs } from '../chartTheme.jsx'

const nextFy = (fy) => {
  const y = Number(fy.slice(0, 4)) + 1
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`
}

const PROFIT_DEFAULT = { revenue: 0, margin: 0, otherIncome: 0, otherExpenses: 0 }
const PROJ_DEFAULT = { revenueGrowth: 0, expenseGrowth: 0, otherExpenses: 0 }
const BE_DEFAULT = { fixedCosts: 0, variablePct: 0, targetProfit: 0 }
const TS_DEFAULT = { desiredProfit: 0, margin: 0, otherExpenses: 0 }

export default function Calculator() {
  const c = CHART
  const cp = chartProps(c)
  const { version } = useRecords()
  const FINANCIAL_YEARS = financialYears()
  const [baseFy, setBaseFy] = useState(latestDataFy)
  const base = useMemo(() => summarize(filterRecords({ fy: baseFy })), [baseFy, version]) // eslint-disable-line react-hooks/exhaustive-deps

  const [pf, setPf] = useState(PROFIT_DEFAULT)
  const [pj, setPj] = useState(PROJ_DEFAULT)
  const [be, setBe] = useState(BE_DEFAULT)
  const [ts, setTs] = useState(TS_DEFAULT)
  const [projTab, setProjTab] = useState('next')

  const profit = estimateProfit(pf)
  const projection = projectNextFy({ baseRevenue: base.revenue, baseExpenses: base.expenses, ...pj })
  const beRes = breakEven(be)
  const tsRes = targetSales(ts)
  const scenarios = scenarioTable({ baseRevenue: base.revenue, baseExpenses: base.expenses, ...pj })
  const projFy = nextFy(baseFy)

  const scenarioChart = [
    { name: `Actual ${baseFy}`, sub: '', Revenue: lakhs(base.revenue), 'Net Profit': lakhs(base.netProfit) },
    ...scenarios.map((s) => ({ name: `+${s.growth}%`, sub: s.name, Revenue: lakhs(s.revenue), 'Net Profit': lakhs(s.netProfit) })),
  ]

  return (
    <div className="page">
      <div className="calc-top">
        <label className="base-select">
          <Database size={18} />
          <select value={baseFy} onChange={(e) => setBaseFy(e.target.value)}>
            {FINANCIAL_YEARS.map((y) => <option key={y} value={y}>Base Data (FY {fyDisplay(y)})</option>)}
          </select>
        </label>
        <TopStat tone="green" icon={Coins} label="Revenue" value={rupee(base.revenue)} />
        <TopStat tone="red" icon={ShoppingCart} label="Expenses" value={rupee(base.expenses)} />
        <TopStat tone="blue" icon={TrendingUp} label="Net Profit" value={rupee(base.netProfit)} />
        <TopStat tone="purple" icon={Percent} label="Margin" value={pct(base.margin)} />
        <TopStat tone="yellow" icon={ChartColumn} label="Transactions" value={num(base.count)} />
      </div>

      <div className="grid calc-grid-1">
        {/* ---------- Estimated profit ---------- */}
        <Card
          title="Estimated Profit Calculator (Margin Based)"
          subtitle="Estimate profit by setting your expected revenue and profit margin."
          icon={Target}
          actions={<ResetBtn onClick={() => setPf(PROFIT_DEFAULT)} />}
        >
          <div className="calc-body">
            <div className="calc-inputs">
              <Row label="Expected Revenue (₹)" req><NumInput value={pf.revenue} onChange={(v) => setPf({ ...pf, revenue: v })} /></Row>
              <Row label="Target Profit Margin (%)" req><NumInput value={pf.margin} onChange={(v) => setPf({ ...pf, margin: v })} step="0.1" /></Row>
              <Row label="Other Income (₹)" hint="Income outside normal sales, e.g. interest or commission."><NumInput value={pf.otherIncome} onChange={(v) => setPf({ ...pf, otherIncome: v })} /></Row>
              <Row label="Other Expenses (₹)" hint="One-off or extra costs not covered by the margin."><NumInput value={pf.otherExpenses} onChange={(v) => setPf({ ...pf, otherExpenses: v })} /></Row>
            </div>
            <Result title="Estimation Result" tone="green">
              <RRow label="Expected Revenue" value={rupee(pf.revenue)} />
              <RRow label={`Estimated Profit (${pf.margin}%)`} value={rupee(profit.grossProfit)} hl="green" />
              <RRow label="Estimated Operating Expenses" value={rupee(profit.operatingExpenses)} />
              <RRow label="Other Income" value={rupee(pf.otherIncome)} />
              <RRow label="Other Expenses" value={rupee(pf.otherExpenses)} />
              <RRow label="Net Profit (Estimated)" value={rupee(profit.netProfit)} hl="green" strong />
              <RRow label="Net Margin (Estimated)" value={pct(profit.netMargin)} />
              <Note>Net Profit = Revenue × Margin + Other Income − Other Expenses. This is an estimate, not actual profit.</Note>
            </Result>
          </div>
        </Card>

        {/* ---------- Projection ---------- */}
        <Card
          title="Projection & Growth Calculator"
          subtitle="Project next period revenue, expenses and profit based on growth or targets."
          icon={ChartNoAxesCombined}
          actions={
            <Segmented size="sm" value={projTab} onChange={setProjTab} options={[
              { value: 'next', label: 'Next FY Projection' }, { value: 'custom', label: 'Custom Projection' },
            ]} />
          }
        >
          {projTab === 'next' ? (
            <div className="calc-body proj">
              <div className="calc-inputs">
                <Row label="Base FY">
                  <select value={baseFy} onChange={(e) => setBaseFy(e.target.value)}>
                    {FINANCIAL_YEARS.map((y) => <option key={y} value={y}>{fyDisplay(y)}</option>)}
                  </select>
                </Row>
                <Row label="Revenue Growth (%)" hint={`Applied to FY ${baseFy} revenue of ${rupee(base.revenue)}`}><NumInput value={pj.revenueGrowth} onChange={(v) => setPj({ ...pj, revenueGrowth: v })} step="0.1" /></Row>
                <Row label="Expense Growth (%)" hint={`Applied to FY ${baseFy} expenses of ${rupee(base.expenses)}`}><NumInput value={pj.expenseGrowth} onChange={(v) => setPj({ ...pj, expenseGrowth: v })} step="0.1" /></Row>
                <Row label="Other Expenses (₹)" hint="New costs expected next year, e.g. a new staff member or shop."><NumInput value={pj.otherExpenses} onChange={(v) => setPj({ ...pj, otherExpenses: v })} /></Row>
                <button className="link-btn" onClick={() => setPj(PROJ_DEFAULT)}><RotateCcw size={14} /> Reset</button>
              </div>
              <div className="proj-result">
                <Result title={`Projected Result (FY ${projFy})`} tone="purple">
                  <RRow label="Projected Revenue" value={rupee(projection.revenue)} />
                  <RRow label="Projected Expenses" value={rupee(projection.expenses)} />
                  <RRow label="Other Expenses" value={rupee(projection.otherExpenses)} />
                  <RRow label="Projected Net Profit" value={rupee(projection.netProfit)} hl="green" strong />
                  <RRow label="Projected Margin" value={pct(projection.margin)} />
                </Result>
                <div className={`growth-tile ${projection.profitGrowth == null ? 'none' : projection.profitGrowth >= 0 ? 'pos' : 'neg'}`}>
                  <span>vs FY {baseFy}<br />Profit Growth</span>
                  {projection.profitGrowth == null ? (
                    <small>No FY {baseFy} profit to compare yet</small>
                  ) : (
                    <>
                      {projection.profitGrowth >= 0 ? <ArrowUp size={26} /> : <ArrowDown size={26} />}
                      <strong>{projection.profitGrowth >= 0 ? '+' : ''}{projection.profitGrowth.toFixed(1)}%</strong>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <CustomProjection baseFy={baseFy} projFy={projFy} baseMargin={base.margin} />
          )}
        </Card>
      </div>

      <div className="grid calc-grid-2">
        {/* ---------- Break-even ---------- */}
        <Card title="Break-Even Calculator" subtitle="Find the sales needed to cover all your costs." icon={Scale}
          actions={<ResetBtn onClick={() => setBe(BE_DEFAULT)} />}>
          <div className="calc-body stacked">
            <div className="calc-inputs">
              <Row label="Fixed Costs (₹)" hint="Rent, salaries and other costs that don't change with sales."><NumInput value={be.fixedCosts} onChange={(v) => setBe({ ...be, fixedCosts: v })} /></Row>
              <Row label="Variable Cost (% of Sales)" hint="Stock and other costs that rise with every sale."><NumInput value={be.variablePct} onChange={(v) => setBe({ ...be, variablePct: v })} step="0.1" /></Row>
              <Row label="Target Profit (₹)"><NumInput value={be.targetProfit} onChange={(v) => setBe({ ...be, targetProfit: v })} /></Row>
            </div>
            <Result title="Break-Even Result" tone="green">
              {beRes.valid ? (
                <>
                  <RRow label="Break-Even Sales" value={rupee(beRes.breakEvenSales)} strong />
                  <RRow label="Contribution Margin" value={pct(beRes.contributionMargin)} />
                  <RRow label="Sales for Target Profit" value={rupee(beRes.salesForTarget)} strong />
                </>
              ) : (
                <div className="alert alert-red">Variable cost must be below 100% of sales.</div>
              )}
              <Note>Break-Even Sales = Fixed Costs ÷ Contribution Margin</Note>
            </Result>
          </div>
        </Card>

        {/* ---------- Target sales ---------- */}
        <Card title="Target Sales Calculator" subtitle="Calculate the sales required to achieve a desired profit." icon={Target}
          actions={<ResetBtn onClick={() => setTs(TS_DEFAULT)} />}>
          <div className="calc-inputs">
            <Row label="Desired Net Profit (₹)"><NumInput value={ts.desiredProfit} onChange={(v) => setTs({ ...ts, desiredProfit: v })} /></Row>
            <Row label="Expected Profit Margin (%)" hint={`Your FY ${baseFy} margin was ${pct(base.margin)}`}><NumInput value={ts.margin} onChange={(v) => setTs({ ...ts, margin: v })} step="0.1" /></Row>
            <Row label="Other Expenses (₹)"><NumInput value={ts.otherExpenses} onChange={(v) => setTs({ ...ts, otherExpenses: v })} /></Row>
          </div>
          <div className="big-result">
            <span className="big-icon"><ChartColumn size={24} /></span>
            <div>
              <span>Required Sales (Estimated)</span>
              <strong>{tsRes.valid ? rupee(tsRes.requiredSales) : rupee(0)}</strong>
              {!tsRes.valid && <small>Enter an expected profit margin above 0% to calculate.</small>}
              {tsRes.valid && <small>≈ {rupee(tsRes.requiredSales / 12)} per month · {rupee(tsRes.requiredSales / 365)} per day</small>}
            </div>
          </div>
          <Note>Required Sales = (Desired Profit + Other Expenses) ÷ Margin</Note>
        </Card>

        {/* ---------- Scenarios ---------- */}
        <Card title="Projection Summary & Scenarios" subtitle={`Compare growth scenarios for FY ${projFy} (expense growth and other expenses from the projection inputs).`} icon={Layers}>
          <div className="table-wrap">
            <table className="data-table compact">
              <thead>
                <tr><th>Scenario</th><th className="r">Revenue (₹)</th><th className="r">Expenses (₹)</th><th className="r">Net Profit (₹)</th><th className="r">Margin</th></tr>
              </thead>
              <tbody>
                {scenarios.map((s) => (
                  <tr key={s.key} className={s.growth === pj.revenueGrowth ? 'hl' : ''}>
                    <td>{s.name} (+{s.growth}%)</td>
                    <td className="r">{num(s.revenue)}</td>
                    <td className="r">{num(s.expenses)}</td>
                    <td className="r">{num(s.netProfit)}</td>
                    <td className="r">{pct(s.margin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="mini-title">Revenue & Net Profit Projection (₹ Lakhs)</h3>
          <ResponsiveContainer width="100%" height={210}>
            <ComposedChart data={scenarioChart} margin={{ top: 18, right: 6, left: -10, bottom: 0 }}>
              <ChartDefs c={c} />
              <CartesianGrid {...cp.grid} />
              <XAxis dataKey="name" {...cp.axis} tick={{ fontSize: 11, fill: c.axis }} interval={0} />
              <YAxis {...cp.axis} tick={{ fontSize: 11, fill: c.axis }} />
              <Tooltip {...cp.tooltip} formatter={(v) => `₹ ${v} L`} labelFormatter={(l, pl) => `${l} ${pl?.[0]?.payload.sub || ''}`} />
              <Legend verticalAlign="top" align="right" height={24} iconSize={10} wrapperStyle={{ fontSize: 12 }} />
              <Bar isAnimationActive={false} dataKey="Revenue" fill="url(#g-scenario)" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="Revenue" position="top" fontSize={10} fill={c.label} />
              </Bar>
              <Line isAnimationActive={false} dataKey="Net Profit" stroke={c.scenarioProfit} strokeWidth={2.5} dot={{ r: 4, fill: c.scenarioProfit }}>
                <LabelList dataKey="Net Profit" position="bottom" fontSize={10} fill={c.label} />
              </Line>
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  )
}

function CustomProjection({ baseFy, projFy, baseMargin }) {
  const { version } = useRecords()
  const baseSeries = useMemo(() => monthlySeries(baseFy), [baseFy, version]) // eslint-disable-line react-hooks/exhaustive-deps
  const months = fyMonths(projFy)
  const [state, setState] = useState(() => ({
    key: baseFy,
    sales: baseSeries.map((m) => Math.round(m.revenue)),
    margin: +baseMargin.toFixed(1),
  }))
  // Re-seed when the base FY changes.
  if (state.key !== baseFy) {
    setState({ key: baseFy, sales: baseSeries.map((m) => Math.round(m.revenue)), margin: +baseMargin.toFixed(1) })
  }
  const totalSales = state.sales.reduce((a, b) => a + b, 0)
  const totalProfit = totalSales * (state.margin / 100)

  return (
    <div className="custom-proj">
      <div className="custom-head">
        <Row label="Profit Margin (%)" hint="Applied to each month's expected sales.">
          <NumInput value={state.margin} onChange={(v) => setState({ ...state, margin: v })} step="0.1" />
        </Row>
        <span className="muted small">Enter the sales you expect each month.</span>
      </div>
      <div className="table-wrap custom-scroll">
        <table className="data-table compact">
          <thead>
            <tr><th>Month</th><th className="r">Expected Sales (₹)</th><th className="r">Projected Profit (₹)</th></tr>
          </thead>
          <tbody>
            {months.map((m, i) => (
              <tr key={m.key}>
                <td>{m.label}</td>
                <td className="r">
                  <input className="cell-input" type="number" value={state.sales[i]}
                    onChange={(e) => {
                      const sales = [...state.sales]
                      sales[i] = e.target.value === '' ? 0 : Number(e.target.value)
                      setState({ ...state, sales })
                    }} />
                </td>
                <td className="r">{num(state.sales[i] * (state.margin / 100))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td>Total FY {projFy} (Estimated)</td><td className="r c-green">{rupee(totalSales)}</td><td className="r c-green">{rupee(totalProfit)}</td></tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

function TopStat({ tone, icon: Icon, label, value }) {
  return (
    <div className={`top-stat tone-${tone}`}>
      <span className="kpi-icon"><Icon size={20} /></span>
      <div><span>{label}</span><strong>{value}</strong></div>
    </div>
  )
}

function Row({ label, hint, req, children }) {
  return (
    <div className="calc-row">
      <span className="calc-label">
        {label}{req && <em>*</em>} {hint && <Hint text={hint} />}
      </span>
      {children}
    </div>
  )
}

function Result({ title, tone, children }) {
  return (
    <div className={`result tone-${tone}`}>
      <h4><ChartColumn size={16} /> {title}</h4>
      {children}
    </div>
  )
}

function RRow({ label, value, hl, strong }) {
  return (
    <div className={`rrow ${hl ? `hl-${hl}` : ''} ${strong ? 'strong' : ''}`}>
      <span>{label}</span><b>{value}</b>
    </div>
  )
}

function Note({ children }) {
  return <p className="note"><Info size={13} /> {children}</p>
}

function ResetBtn({ onClick }) {
  return <button className="link-btn" onClick={onClick}><RotateCcw size={14} /> Reset</button>
}

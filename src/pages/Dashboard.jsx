import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  PieChart, Pie, Cell, AreaChart, Area, LabelList,
} from 'recharts'
import {
  Coins, ShoppingCart, TrendingUp, Percent, ChartColumn, FileSpreadsheet, FileDown, RefreshCw,
  ArrowUp, ArrowDown, ArrowRight,
} from 'lucide-react'
import { financialYears, latestDataFy, fyMonths, fyDisplay, RECORDS } from '../data/records.js'
import { useRecords } from '../data/store.jsx'
import {
  filterRecords, summarize, monthlySeries, expenseByCategory, previousFy,
} from '../utils/finance.js'
import { rupee, rupeeShort, lakhs, pct, num, dmy, growth, amount2 } from '../utils/format.js'
const loadExporters = () => import('../utils/exporters.js')
import { CHART, chartProps, ChartDefs } from '../chartTheme.jsx'
import { KpiCard, Segmented, Field, Card, PaymentType, TypePill } from '../components/ui.jsx'


export default function Dashboard() {
  const c = CHART
  const cp = chartProps(c)
  const PIE_COLORS = c.pie
  const { version } = useRecords()
  const FINANCIAL_YEARS = financialYears()
  const LAST_DATE = RECORDS.length ? RECORDS[RECORDS.length - 1].date : null
  const [fy, setFy] = useState(latestDataFy)
  const [month, setMonth] = useState('all')
  const [paymentType, setPaymentType] = useState('all')
  const [txType, setTxType] = useState('all')
  const [compare, setCompare] = useState(true)
  const [compareFy, setCompareFy] = useState(() => previousFy(latestDataFy()))
  const [trendMode, setTrendMode] = useState('volume')

  const otherFys = FINANCIAL_YEARS.filter((y) => y !== fy)
  const cmpFy = compare && otherFys.includes(compareFy) ? compareFy : null

  const changeFy = (v) => {
    setFy(v)
    setMonth('all')
    const prev = previousFy(v)
    setCompareFy(FINANCIAL_YEARS.includes(prev) ? prev : FINANCIAL_YEARS.find((y) => y !== v))
  }

  // Same month in the comparison FY (e.g. 2024-03 -> 2023-03)
  const cmpMonth = useMemo(() => {
    if (month === 'all' || !cmpFy) return 'all'
    const idx = fyMonths(fy).findIndex((m) => m.key === month)
    return fyMonths(cmpFy)[idx].key
  }, [month, fy, cmpFy])

  const data = useMemo(() => {
    const cur = filterRecords({ fy, month, paymentType })
    const prev = cmpFy ? filterRecords({ fy: cmpFy, month: cmpMonth, paymentType }) : null
    const typed = txType === 'all' ? cur : cur.filter((r) => r.type === txType)
    const prevTyped = prev && (txType === 'all' ? prev : prev.filter((r) => r.type === txType))
    const series = monthlySeries(fy, { paymentType })
    const cmpSeries = cmpFy ? monthlySeries(cmpFy, { paymentType }) : null
    const trend = series.map((m, i) => {
      const rows = filterRecords({ fy, month: m.key, paymentType, txType })
      return {
        short: m.short,
        label: m.label,
        volume: rows.length,
        amount: lakhs(rows.reduce((a, r) => a + r.credit + r.debit, 0)),
        idx: i,
      }
    })
    return {
      s: summarize(cur),
      p: prev ? summarize(prev) : null,
      count: typed.length,
      prevCount: prevTyped?.length,
      series,
      cmpSeries,
      categories: expenseByCategory(cur),
      recent: typed.slice(-5).reverse(),
      trend,
    }
  }, [fy, month, paymentType, txType, cmpFy, cmpMonth, version]) // eslint-disable-line react-hooks/exhaustive-deps

  const { s, p } = data
  const vs = cmpFy ? `vs FY ${cmpFy}` : ''
  const ch = (a, b) => (p ? growth(a, b) : null)
  const changeText = (g) => (g == null ? '' : `${g >= 0 ? '+' : ''}${g.toFixed(1)}% ${vs}`)
  // Margin change only makes sense when both periods have sales.
  const marginPp = p && p.revenue && s.revenue ? s.margin - p.margin : null
  const periodLabel = month === 'all' ? `FY ${fy}` : fyMonths(fy).find((m) => m.key === month).label

  const summaryRows = data.series.map((m, i) => ({
    ...m,
    yoy: data.cmpSeries ? growth(m.revenue, data.cmpSeries[i].revenue) : null,
  }))
  const tot = summarize(filterRecords({ fy, paymentType }))
  const totPrev = cmpFy ? summarize(filterRecords({ fy: cmpFy, paymentType })) : null

  const chartData = data.series.map((m) => ({
    name: m.short,
    year: m.year,
    Revenue: lakhs(m.revenue),
    Expenses: lakhs(m.expenses),
    'Net Profit': lakhs(m.netProfit),
  }))

  const doExcel = async () => {
    const { exportExcel } = await loadExporters()
    exportExcel(`Dashboard_FY_${fy}.xlsx`, [
      {
        name: 'KPIs',
        rows: [
          { Metric: 'Period', Value: periodLabel, Compare: cmpFy ? `FY ${cmpFy}` : '' },
          { Metric: 'Total Revenue (Rs)', Value: s.revenue, Compare: p?.revenue ?? '' },
          { Metric: 'Total Expenses (Rs)', Value: s.expenses, Compare: p?.expenses ?? '' },
          { Metric: 'Net Profit (Rs)', Value: s.netProfit, Compare: p?.netProfit ?? '' },
          { Metric: 'Net Profit Margin (%)', Value: +s.margin.toFixed(2), Compare: p ? +p.margin.toFixed(2) : '' },
          { Metric: 'Total Transactions', Value: data.count, Compare: data.prevCount ?? '' },
        ],
      },
      {
        name: 'Monthly Summary',
        rows: summaryRows.map((m) => ({
          Month: m.label,
          'Revenue (Rs)': m.revenue,
          'Expenses (Rs)': m.expenses,
          'Net Profit (Rs)': m.netProfit,
          'Margin %': +m.margin.toFixed(2),
          'YoY Revenue %': m.yoy == null ? '' : +m.yoy.toFixed(2),
        })),
      },
      {
        name: 'Expenses by Category',
        rows: data.categories.map((c) => ({ Category: c.name, 'Amount (Rs)': c.value, 'Share %': +c.share.toFixed(2) })),
      },
    ])
  }

  const doPdf = async () => {
    const { exportTablePdf } = await loadExporters()
    exportTablePdf(
      `Dashboard_FY_${fy}.pdf`,
      `Monthly Summary: FY ${fy}`,
      `Revenue Rs. ${amount2(tot.revenue)} | Expenses Rs. ${amount2(tot.expenses)} | Net Profit Rs. ${amount2(tot.netProfit)} | Margin ${tot.margin.toFixed(1)}%`,
      ['Month', 'Revenue (Rs)', 'Expenses (Rs)', 'Net Profit (Rs)', 'Margin %', 'YoY Revenue %'],
      [
        ...summaryRows.map((m) => [
          m.label, amount2(m.revenue), amount2(m.expenses), amount2(m.netProfit), m.margin.toFixed(1),
          m.yoy == null ? '-' : `${m.yoy >= 0 ? '+' : ''}${m.yoy.toFixed(1)}`,
        ]),
        ['Total (FY)', amount2(tot.revenue), amount2(tot.expenses), amount2(tot.netProfit), tot.margin.toFixed(1),
          totPrev ? `${growth(tot.revenue, totPrev.revenue).toFixed(1)}` : '-'],
      ],
    )
  }

  return (
    <div className="page">
      <div className="filters card dash-filters">
        <Field label="Financial Year">
          <select value={fy} onChange={(e) => changeFy(e.target.value)}>
            {FINANCIAL_YEARS.map((y) => <option key={y} value={y}>{fyDisplay(y)}</option>)}
          </select>
        </Field>
        <Field label="Month">
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="all">All Months</option>
            {fyMonths(fy).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </Field>
        <Field label="Payment Type">
          <select value={paymentType} onChange={(e) => setPaymentType(e.target.value)}>
            <option value="all">All (UPI, Paytm, Others)</option>
            <option value="Paytm">Paytm Business</option>
            <option value="UPI">UPI</option>
            <option value="Bank">Others (Bank)</option>
          </select>
        </Field>
        <Field label="Transaction Type">
          <Segmented value={txType} onChange={setTxType} options={[
            { value: 'all', label: 'All' }, { value: 'Income', label: 'Income' }, { value: 'Expense', label: 'Expense' },
          ]} />
        </Field>
        <label className="switch-field">
          <span>Compare YoY</span>
          <button className={`switch ${compare ? 'on' : ''}`} onClick={() => setCompare((c) => !c)} aria-pressed={compare}>
            <i />
          </button>
        </label>
        <Field label="Compare With">
          <select value={compareFy} disabled={!compare} onChange={(e) => setCompareFy(e.target.value)}>
            {otherFys.map((y) => <option key={y} value={y}>{fyDisplay(y)}</option>)}
          </select>
        </Field>
        <div className="filters-end">
          <div className="btn-row">
            <button className="btn btn-light" onClick={doExcel}><FileSpreadsheet size={17} className="c-excel" /> Export Excel</button>
            <button className="btn btn-light" onClick={doPdf}><FileDown size={17} className="c-pdf" /> Export PDF</button>
          </div>
          <span className="updated"><RefreshCw size={13} /> {LAST_DATE ? `Data up to ${dmy(LAST_DATE)}` : 'No statements uploaded yet'}</span>
        </div>
      </div>

      <div className="kpi-row">
        <KpiCard tone="green" icon={Coins} label="Total Revenue" value={rupee(s.revenue)}
          change={ch(s.revenue, p?.revenue)} changeLabel={changeText(ch(s.revenue, p?.revenue))} />
        <KpiCard tone="red" icon={ShoppingCart} label="Total Expenses" value={rupee(s.expenses)} invert
          change={ch(s.expenses, p?.expenses)} changeLabel={changeText(ch(s.expenses, p?.expenses))} />
        <KpiCard tone="blue" icon={TrendingUp} label="Net Profit" value={rupee(s.netProfit)}
          change={ch(s.netProfit, p?.netProfit)} changeLabel={changeText(ch(s.netProfit, p?.netProfit))} />
        <KpiCard tone="purple" icon={Percent} label="Net Profit Margin" value={pct(s.margin)}
          change={marginPp} changeLabel={marginPp == null ? '' : `${marginPp >= 0 ? '+' : ''}${marginPp.toFixed(1)} pp ${vs}`} />
        <KpiCard tone="yellow" icon={ChartColumn} label="Total Transactions" value={num(data.count)}
          change={ch(data.count, data.prevCount)} changeLabel={changeText(ch(data.count, data.prevCount))} />
      </div>

      <div className="grid dash-grid-1">
        <Card title={`Monthly Revenue vs Expenses: FY ${fy}`} className="chart-card">
          <ResponsiveContainer width="100%" height={290}>
            <ComposedChart data={chartData} margin={{ top: 22, right: 8, left: 0, bottom: 0 }}>
              <ChartDefs c={c} />
              <CartesianGrid {...cp.grid} />
              <XAxis dataKey="name" {...cp.axis} />
              <YAxis {...cp.axis} width={44} label={{ value: '₹ Lakhs', angle: -90, position: 'insideLeft', fontSize: 11, fill: c.axis }} />
              <Tooltip {...cp.tooltip} formatter={(v) => `₹ ${v} L`} />
              <Legend verticalAlign="top" align="right" height={28} iconSize={10} wrapperStyle={{ fontSize: 12 }} />
              <Bar isAnimationActive={false} dataKey="Revenue" fill="url(#g-revenue)" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="Revenue" position="top" fontSize={10} fill={c.label} formatter={(v) => `${v}L`} />
              </Bar>
              <Bar isAnimationActive={false} dataKey="Expenses" fill="url(#g-expenses)" radius={[6, 6, 0, 0]} />
              <Line isAnimationActive={false} dataKey="Net Profit" stroke={c.profit} strokeWidth={2.5} dot={{ r: 3.5, fill: c.dotFill, stroke: c.profit, strokeWidth: 2 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>

        <Card title="YoY Performance" subtitle={cmpFy ? `${periodLabel} vs FY ${cmpFy}${month !== 'all' ? ' (same month)' : ''}` : 'Turn on Compare YoY to see changes'}>
          <div className="yoy-list">
            <YoyRow tone="green" icon={ChartColumn} label="Revenue" value={rupeeShort(s.revenue)} g={ch(s.revenue, p?.revenue)} />
            <YoyRow tone="red" icon={ShoppingCart} label="Expenses" value={rupeeShort(s.expenses)} g={ch(s.expenses, p?.expenses)} invert />
            <YoyRow tone="blue" icon={TrendingUp} label="Net Profit" value={rupeeShort(s.netProfit)} g={ch(s.netProfit, p?.netProfit)} />
            <YoyRow tone="purple" icon={Percent} label="Profit Margin" value={pct(s.margin)} g={marginPp} unit="pp" />
          </div>
        </Card>

        <Card title={`Expenses by Category: ${periodLabel}`}>
          {data.categories.length === 0 ? (
            <div className="empty-box">No expenses recorded for {periodLabel}.</div>
          ) : (
          <div className="donut-wrap">
            <div className="donut">
              <ResponsiveContainer width="100%" height={210}>
                <PieChart>
                  <Pie isAnimationActive={false} data={data.categories} dataKey="value" nameKey="name" innerRadius={62} outerRadius={95} paddingAngle={1} stroke="none">
                    {data.categories.map((c, i) => <Cell key={c.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip {...cp.tooltip} formatter={(v) => rupee(v)} />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <strong>{rupeeShort(s.expenses)}</strong>
                <span>Total Expenses</span>
              </div>
            </div>
            <ul className="legend">
              {data.categories.map((c, i) => (
                <li key={c.name}>
                  <i style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span>{c.name}</span>
                  <b>{pct(c.share)}</b>
                </li>
              ))}
            </ul>
          </div>
          )}
        </Card>
      </div>

      <div className="grid dash-grid-2">
        <Card title={`Monthly Summary: FY ${fy}`}>
          <div className="table-wrap summary-scroll">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th>Month</th><th className="r">Revenue (₹)</th><th className="r">Expenses (₹)</th>
                  <th className="r">Net Profit (₹)</th><th className="r">Margin %</th><th className="r">YoY Revenue %</th>
                </tr>
              </thead>
              <tbody>
                {summaryRows.map((m) => (
                  <tr key={m.key} className={m.key === month ? 'hl' : ''}>
                    <td>{m.label}</td>
                    <td className="r">{num(m.revenue)}</td>
                    <td className="r">{num(m.expenses)}</td>
                    <td className="r c-green">{num(m.netProfit)}</td>
                    <td className="r">{pct(m.margin)}</td>
                    <td className="r"><Growth g={m.yoy} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total (FY)</td>
                  <td className="r c-green">{num(tot.revenue)}</td>
                  <td className="r c-red">{num(tot.expenses)}</td>
                  <td className="r c-green">{num(tot.netProfit)}</td>
                  <td className="r">{pct(tot.margin)}</td>
                  <td className="r"><Growth g={totPrev ? growth(tot.revenue, totPrev.revenue) : null} /></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <Card title="Transaction Trend" actions={
          <Segmented size="sm" value={trendMode} onChange={setTrendMode} options={[
            { value: 'volume', label: 'Volume' }, { value: 'amount', label: 'Amount' },
          ]} />
        }>
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={data.trend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <ChartDefs c={c} />
              <CartesianGrid {...cp.grid} />
              <XAxis dataKey="short" {...cp.axis} />
              <YAxis {...cp.axis} width={40} />
              <Tooltip
                {...cp.tooltip}
                labelFormatter={(_, pl) => pl?.[0]?.payload.label}
                formatter={(v) => (trendMode === 'volume' ? [`${v} transactions`, 'Volume'] : [`₹ ${v} L`, 'Amount'])}
              />
              <Area isAnimationActive={false} type="monotone" dataKey={trendMode} stroke={c.area} strokeWidth={2.5} fill="url(#g-area)" dot={{ r: 3.5, fill: c.dotFill, stroke: c.area, strokeWidth: 2 }} activeDot={{ r: 6, fill: '#fff', stroke: c.area, strokeWidth: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Recent Transactions" actions={<Link to="/statements" className="link">View All <ArrowRight size={15} /></Link>}>
          <div className="table-wrap">
            <table className="data-table compact">
              <thead>
                <tr><th>Date</th><th>Payment Type</th><th>Remarks</th><th className="r">Amount (₹)</th><th>Type</th></tr>
              </thead>
              <tbody>
                {data.recent.map((r) => (
                  <tr key={r.id}>
                    <td>{dmy(r.date)}</td>
                    <td><PaymentType type={r.paymentType} /></td>
                    <td className="desc">{r.remarks}</td>
                    <td className="r">{amount2(r.credit || r.debit)}</td>
                    <td><TypePill type={r.type} /></td>
                  </tr>
                ))}
                {!data.recent.length && <tr><td colSpan={5} className="empty">No transactions.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  )
}

function Growth({ g }) {
  if (g == null) return <span className="muted">–</span>
  return (
    <span className={g >= 0 ? 'c-green' : 'c-red'}>
      {g >= 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />} {g >= 0 ? '+' : ''}{g.toFixed(1)}%
    </span>
  )
}

function YoyRow({ tone, icon: Icon, label, value, g, invert, unit = '%' }) {
  const good = g == null ? null : (g >= 0) !== !!invert
  return (
    <div className="yoy-row">
      <span className={`yoy-icon tone-${tone}`}><Icon size={18} /></span>
      <div className="yoy-text">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      {g != null && (
        <span className={`chip ${good ? 'chip-green' : 'chip-red'}`}>
          {g >= 0 ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
          {g >= 0 ? '+' : ''}{g.toFixed(1)}{unit === 'pp' ? ' pp' : '%'}
        </span>
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  FileText, Upload, Plus, FileSpreadsheet, FileDown, Search, RotateCcw, Calendar, Database,
  ArrowUp, ArrowDown, ArrowLeftRight, Coins, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  ArrowUpDown,
} from 'lucide-react'
import { financialYears, latestDataFy, fyBounds, fyDisplay, PAYMENT_TYPE_LABEL, RECORDS } from '../data/records.js'
import { useRecords } from '../data/store.jsx'
import { filterRecords, summarize, closingBalance } from '../utils/finance.js'
import { rupee, amount2, num, dmy, dMonY } from '../utils/format.js'
const loadExporters = () => import('../utils/exporters.js')
import { Field, Segmented, PaymentType, CategoryPill, TypePill, DateField } from '../components/ui.jsx'
import UploadPanel from '../components/UploadPanel.jsx'

const initial = (fy = latestDataFy()) => ({
  fy,
  paymentType: 'all',
  txType: 'all',
  ...fyBounds(fy),
  search: '',
})

export default function Statements() {
  const location = useLocation()
  const { version } = useRecords()
  const [tab, setTab] = useState(location.state?.tab === 'upload' ? 'upload' : 'records')
  const [f, setF] = useState(initial)
  const [sortAsc, setSortAsc] = useState(true)
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(100)

  const set = (patch) => {
    setF((prev) => ({ ...prev, ...patch }))
    setPage(1)
  }

  const records = useMemo(() => {
    const list = filterRecords({
      fy: null,
      from: f.from,
      to: f.to,
      paymentType: f.paymentType,
      txType: f.txType,
      search: f.search,
    })
    return sortAsc ? list : [...list].reverse()
  }, [f, sortAsc, version]) // eslint-disable-line react-hooks/exhaustive-deps -- version: records reloaded

  const totals = useMemo(() => summarize(records), [records])
  const closing = useMemo(() => closingBalance(f.to), [f.to, version]) // eslint-disable-line react-hooks/exhaustive-deps

  const pages = Math.max(1, Math.ceil(records.length / perPage))
  const cur = Math.min(page, pages)
  const start = (cur - 1) * perPage
  const pageRows = records.slice(start, start + perPage)
  const pageTotals = summarize(pageRows)

  const rangeLabel = `${dMonY(f.from)} – ${dMonY(f.to)}`
  const fyRange = fyBounds(f.fy)
  const isFullFy = f.from === fyRange.from && f.to === fyRange.to
  const fileBase = `Statements_${f.from}_to_${f.to}`

  const doExcel = async () => {
    const { exportExcel, recordRows } = await loadExporters()
    exportExcel(`${fileBase}.xlsx`, [
      { name: 'Transactions', rows: recordRows(records) },
      {
        name: 'Summary',
        rows: [
          { Item: 'Period', Value: rangeLabel },
          { Item: 'Payment Type', Value: f.paymentType === 'all' ? 'All' : PAYMENT_TYPE_LABEL[f.paymentType] },
          { Item: 'Transaction Type', Value: f.txType === 'all' ? 'All' : f.txType },
          { Item: 'Total Records', Value: totals.count },
          { Item: 'Total Income (Rs)', Value: totals.income },
          { Item: 'Total Expense (Rs)', Value: totals.expenses },
          { Item: 'Paytm Settlements to Bank (Rs, not income)', Value: totals.transfers },
          { Item: 'Net Movement (Rs)', Value: totals.netMovement },
          { Item: `Bank Closing Balance on ${dMonY(f.to)} (Rs)`, Value: closing },
        ],
      },
    ])
  }

  const doPdf = async () => {
    const { exportStatementsPdf } = await loadExporters()
    exportStatementsPdf(`${fileBase}.pdf`, records, `Transaction Records: ${rangeLabel}`, [
      `Records: ${num(totals.count)}   Income: Rs. ${amount2(totals.income)}   Expense: Rs. ${amount2(totals.expenses)}   Net movement: Rs. ${amount2(totals.netMovement)}`,
    ])
  }

  return (
    <div className="page">
      <div className="toolbar">
        <div className="tabs">
          <button className={`tab-btn ${tab === 'records' ? 'active' : ''}`} onClick={() => setTab('records')}>
            <FileText size={17} /> Transaction Records
          </button>
          <button className={`tab-btn ${tab === 'upload' ? 'active' : ''}`} onClick={() => setTab('upload')}>
            <Upload size={17} /> Upload Statement
          </button>
        </div>
        <div className="toolbar-actions">
          <button className="btn btn-green" onClick={() => setTab('upload')}>
            <Plus size={17} /> Upload File
          </button>
          <button className="btn btn-light" onClick={doExcel} disabled={!records.length}>
            <FileSpreadsheet size={17} className="c-excel" /> Export Excel
          </button>
          <button className="btn btn-light" onClick={doPdf} disabled={!records.length}>
            <FileDown size={17} className="c-pdf" /> Export PDF
          </button>
        </div>
      </div>

      {tab === 'upload' ? (
        <UploadPanel
          onImported={(recs) => {
            // Point the records view at the newest FY in the file just imported.
            const fy = recs.reduce((m, r) => (r.fy > m ? r.fy : m), recs[0]?.fy || latestDataFy())
            setF(initial(fy))
            setPage(1)
          }}
          onDone={() => setTab('records')}
        />
      ) : (
        <>
          <div className="filters card">
            <Field label="FY Year">
              <select value={f.fy} onChange={(e) => set({ fy: e.target.value, ...fyBounds(e.target.value) })}>
                <option value="all">All</option>
                {financialYears().map((y) => (
                  <option key={y} value={y}>{fyDisplay(y)}</option>
                ))}
              </select>
            </Field>
            <Field label="Payment Type">
              <select value={f.paymentType} onChange={(e) => set({ paymentType: e.target.value })}>
                <option value="all">All (UPI, Paytm, Others)</option>
                <option value="Paytm">Paytm Business</option>
                <option value="UPI">UPI</option>
                <option value="Bank">Others (Bank)</option>
              </select>
            </Field>
            <Field label="Transaction Type">
              <Segmented
                value={f.txType}
                onChange={(v) => set({ txType: v })}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'Income', label: 'Income' },
                  { value: 'Expense', label: 'Expense' },
                  { value: 'Transfer', label: 'Transfer' },
                ]}
              />
            </Field>
            <Field label={!isFullFy ? 'Date Range' : f.fy === 'all' ? 'Date Range (All years)' : `Date Range (FY ${fyDisplay(f.fy)}: Apr – Mar)`}>
              <div className="date-range">
                <Calendar size={16} />
                <DateField label="From" value={f.from} min={fyRange.from} max={f.to} onChange={(v) => set({ from: v })} />
                <span>–</span>
                <DateField label="To" value={f.to} min={f.from} max={fyRange.to} onChange={(v) => set({ to: v })} />
              </div>
            </Field>
            <Field label="Search" className="grow">
              <div className="search">
                <Search size={16} />
                <input
                  placeholder="Search by remarks / reference / amount…"
                  value={f.search}
                  onChange={(e) => set({ search: e.target.value })}
                />
              </div>
            </Field>
            <button className="btn btn-outline clear" onClick={() => { setF(initial()); setPage(1) }}>
              <RotateCcw size={15} /> Clear
            </button>
          </div>

          <div className="stat-strip">
            <MiniStat tone="blue" icon={Database} label={`Total Records (${!isFullFy ? rangeLabel : f.fy === 'all' ? 'All years' : `FY ${fyDisplay(f.fy)}`})`} value={num(totals.count)} />
            <MiniStat tone="green" icon={ArrowUp} label="Total Income (Credited)" value={rupee(totals.income)} sub={totals.transfers ? `Excl. ${rupee(totals.transfers)} Paytm settlements` : null} />
            <MiniStat tone="red" icon={ArrowDown} label="Total Expense (Debited)" value={rupee(totals.expenses)} />
            <MiniStat tone="navy" icon={ArrowLeftRight} label="Net Movement" value={rupee(totals.netMovement)} />
            <MiniStat tone="purple" icon={Coins} label={`Bank Closing Balance (as on ${dMonY(f.to)})`} value={rupee(closing)} />
          </div>

          <div className="card table-card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>FY Year</th>
                    <th>Payment Type</th>
                    <th className="sortable" onClick={() => setSortAsc((s) => !s)}>
                      Date <ArrowUpDown size={13} />
                    </th>
                    <th>Remarks / Description</th>
                    <th>Category</th>
                    <th>Income / Expense</th>
                    <th className="r">Amount Credited (₹)</th>
                    <th className="r">Amount Debited (₹)</th>
                    <th className="r">Balance (₹)</th>
                    <th>Reference / UTR</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r, i) => (
                    <tr key={r.id}>
                      <td className="muted">{start + i + 1}</td>
                      <td>{r.fy}</td>
                      <td><PaymentType type={r.paymentType} /></td>
                      <td>{dmy(r.date)}</td>
                      <td className="desc">{r.remarks}</td>
                      <td><CategoryPill category={r.category} /></td>
                      <td><TypePill type={r.type} /></td>
                      <td className="r">{r.credit ? amount2(r.credit) : '–'}</td>
                      <td className="r">{r.debit ? amount2(r.debit) : '–'}</td>
                      <td className="r">{r.balance != null ? amount2(r.balance) : '–'}</td>
                      <td className="mono">{r.ref}</td>
                    </tr>
                  ))}
                  {!pageRows.length && (
                    <tr>
                      <td colSpan={11} className="empty">
                        {RECORDS.length
                          ? 'No transactions match these filters.'
                          : <>No transactions yet. <button className="link-btn inline" onClick={() => setTab('upload')}>Upload a statement</button> to get started.</>}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="page-summary">
              <span>
                <FileText size={17} /> <b>Page Summary</b> (Records {records.length ? start + 1 : 0} – {start + pageRows.length} of {num(records.length)})
              </span>
              <span className="c-green">Total Income (Credited): <b>{rupee(pageTotals.income)}</b></span>
              <span className="c-red">Total Expense (Debited): <b>{rupee(pageTotals.expenses)}</b></span>
              <span className="c-blue">Net Movement: <b>{rupee(pageTotals.netMovement)}</b></span>
            </div>

            <div className="pager">
              <div className="per-page">
                Show
                <select value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1) }}>
                  {[25, 50, 100, 200].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                records per page
              </div>
              <Pagination page={cur} pages={pages} onPage={setPage} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function MiniStat({ tone, icon: Icon, label, value, sub }) {
  return (
    <div className={`mini-stat tone-${tone}`}>
      <span className="mini-icon"><Icon size={20} /></span>
      <div>
        <span className="mini-label">{label}</span>
        <strong>{value}</strong>
        {sub && <span className="mini-sub">{sub}</span>}
      </div>
    </div>
  )
}

function Pagination({ page, pages, onPage }) {
  const nums = new Set([1, 2, page - 1, page, page + 1, pages - 1, pages].filter((n) => n >= 1 && n <= pages))
  const list = [...nums].sort((a, b) => a - b)
  const items = []
  list.forEach((n, i) => {
    if (i && n - list[i - 1] > 1) items.push(<span key={`gap${n}`} className="gap">…</span>)
    items.push(
      <button key={n} className={`pg ${n === page ? 'active' : ''}`} onClick={() => onPage(n)}>
        {n}
      </button>,
    )
  })
  return (
    <div className="pagination">
      <button className="pg" disabled={page === 1} onClick={() => onPage(1)} aria-label="First page"><ChevronsLeft size={16} /></button>
      <button className="pg" disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
      {items}
      <button className="pg" disabled={page === pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
      <button className="pg" disabled={page === pages} onClick={() => onPage(pages)} aria-label="Last page"><ChevronsRight size={16} /></button>
    </div>
  )
}

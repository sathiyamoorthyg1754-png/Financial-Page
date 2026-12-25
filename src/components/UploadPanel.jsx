import { useMemo, useRef, useState } from 'react'
import {
  CloudUpload, Landmark, CircleCheck, Info, X, Upload, TriangleAlert, Copy, Trash2, ArrowRight, LoaderCircle,
} from 'lucide-react'
import { num, rupee, dmy, amount2 } from '../utils/format.js'
import { FIELDS, findHeaderRow, guessMapping, buildRecords, dupKey } from '../utils/importer.js'
import { RECORDS, PAYMENT_TYPE_LABEL } from '../data/records.js'
import { useRecords } from '../data/store.jsx'
import { friendlyDbError } from '../data/store.jsx'
import { TypePill } from './ui.jsx'

const MAX_MB = 50
const STEPS = ['Upload File', 'Review & Map', 'Import Data']
const colName = (i) => {
  let s = ''
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

export default function UploadPanel({ onDone, onImported }) {
  const { importRecords, deleteImport, imports, status, error: dbError, version } = useRecords()
  const [source, setSource] = useState('Bank')
  const [file, setFile] = useState(null)
  const [book, setBook] = useState(null) // { sheets: {name: rows}, names }
  const [sheet, setSheet] = useState('')
  const [headerIndex, setHeaderIndex] = useState(0)
  const [mapping, setMapping] = useState({})
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(null) // { count, duplicates, errors }
  const inputRef = useRef(null)

  const reset = () => {
    setFile(null)
    setBook(null)
    setSheet('')
    setMapping({})
    setError('')
    setDone(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  function pickSheet(names, sheets, name) {
    const rows = sheets[name]
    const h = findHeaderRow(rows)
    setSheet(name)
    setHeaderIndex(h)
    setMapping(guessMapping(rows[h] || []))
  }

  async function handle(f) {
    reset()
    if (!f) return
    const ext = f.name.split('.').pop().toLowerCase()
    if (!['xlsx', 'xls', 'csv', 'pdf'].includes(ext)) {
      setError('Unsupported file type. Use XLSX, XLS or CSV.')
      return
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`File is larger than ${MAX_MB} MB.`)
      return
    }
    if (ext === 'pdf') {
      setError('PDF statements cannot be imported yet. Download the statement as Excel (XLSX) or CSV from your bank / Paytm and upload that.')
      return
    }
    setFile(f)
    try {
      const XLSX = await import('xlsx')
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true })
      const sheets = {}
      for (const n of wb.SheetNames) {
        sheets[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, blankrows: false, defval: '' })
      }
      const names = wb.SheetNames.filter((n) => sheets[n].length > 1)
      if (!names.length) {
        setError('This file has no rows to import.')
        return
      }
      setBook({ sheets, names })
      pickSheet(names, sheets, names[0])
    } catch {
      setError('Could not read this file. Is it a valid Excel/CSV statement?')
    }
  }

  const rows = useMemo(() => book?.sheets[sheet] || [], [book, sheet])
  const headers = rows[headerIndex] || []
  const width = Math.max(headers.length, ...rows.slice(headerIndex, headerIndex + 30).map((r) => r.length))
  const canMap = mapping.date >= 0 && (mapping.credit >= 0 || mapping.debit >= 0 || mapping.amount >= 0)

  const existingKeys = useMemo(() => new Set(RECORDS.map(dupKey)), [version]) // eslint-disable-line react-hooks/exhaustive-deps
  const result = useMemo(
    () => (book && canMap ? buildRecords(rows, headerIndex, mapping, { source, existingKeys }) : { rows: [] }),
    [book, rows, headerIndex, mapping, source, existingKeys, canMap],
  )
  const fresh = result.rows.filter((r) => r.status === 'new')
  const dups = result.rows.filter((r) => r.status === 'duplicate')
  const errs = result.rows.filter((r) => r.status === 'error')
  const freshCredit = fresh.reduce((a, r) => a + r.record.credit, 0)
  const freshDebit = fresh.reduce((a, r) => a + r.record.debit, 0)

  async function doImport() {
    setSaving(true)
    setError('')
    try {
      await importRecords(
        fresh.map((r) => r.record),
        { fileName: file.name, sheet, source, skippedDuplicates: dups.length, skippedErrors: errs.length },
      )
      setDone({ count: fresh.length, duplicates: dups.length, errors: errs.length })
      onImported?.(fresh.map((r) => r.record))
    } catch (e) {
      setError(friendlyDbError(e))
    } finally {
      setSaving(false)
    }
  }

  async function removeImport(imp) {
    if (!window.confirm(`Delete the ${imp.count} transactions imported from "${imp.fileName}"? This cannot be undone.`)) return
    try {
      await deleteImport(imp.id)
    } catch (e) {
      setError(friendlyDbError(e))
    }
  }

  const step = done ? 3 : book ? 1 : 0

  return (
    <div className="upload-stack">
      <div className="card upload">
        <div className="steps">
          {STEPS.map((s, i) => (
            <div key={s} className={`step ${i <= step ? 'done' : ''}`}>
              <span className="step-no">{i < step ? <CircleCheck size={16} /> : i + 1}</span>
              <span>{s}</span>
            </div>
          ))}
        </div>

        {status === 'error' && <div className="alert alert-red"><TriangleAlert size={18} /> {dbError}</div>}

        {!book && !done && (
          <>
            <div className="source-cards">
              <button className={`source ${source === 'Bank' ? 'active' : ''}`} onClick={() => setSource('Bank')}>
                <Landmark size={30} />
                <div>
                  <strong>Bank Statement</strong>
                  <span>Upload your bank statement (Excel / CSV)</span>
                </div>
              </button>
              <button className={`source ${source === 'Paytm' ? 'active' : ''}`} onClick={() => setSource('Paytm')}>
                <span className="pay pay-paytm big"><b>pay</b><i>tm</i></span>
                <div>
                  <strong>Paytm Business Report</strong>
                  <span>Upload transaction report downloaded from Paytm Business</span>
                </div>
              </button>
            </div>
            <div
              className={`dropzone ${drag ? 'drag' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files[0]) }}
              onClick={() => inputRef.current?.click()}
            >
              <CloudUpload size={44} />
              <p>Drag and drop your {source === 'Bank' ? 'bank statement' : 'Paytm report'} here, or <u>browse</u></p>
              <small>Supported formats: XLSX, XLS, CSV · Max size: {MAX_MB} MB</small>
              <input ref={inputRef} type="file" hidden accept=".xlsx,.xls,.csv,.pdf" onChange={(e) => handle(e.target.files[0])} />
            </div>
          </>
        )}

        {error && <div className="alert alert-red"><TriangleAlert size={18} /> {error}</div>}

        {done && (
          <div className="import-done">
            <CircleCheck size={44} className="c-green" />
            <h3>{num(done.count)} transaction{done.count === 1 ? '' : 's'} imported</h3>
            <p>
              From “{file?.name}”.
              {done.duplicates > 0 && ` ${num(done.duplicates)} duplicate${done.duplicates === 1 ? '' : 's'} skipped.`}
              {done.errors > 0 && ` ${num(done.errors)} row${done.errors === 1 ? '' : 's'} with problems skipped.`}
            </p>
            <div className="btn-row">
              <button className="btn btn-green" onClick={onDone}>View Transaction Records <ArrowRight size={16} /></button>
              <button className="btn btn-light" onClick={reset}><Upload size={16} /> Upload another file</button>
            </div>
          </div>
        )}

        {book && !done && (
          <>
            <div className="file-row">
              <CircleCheck size={20} className="c-green" />
              <div>
                <strong>{file.name}</strong>
                <span>{source === 'Bank' ? 'Bank Statement' : 'Paytm Business'} · {(file.size / 1024).toFixed(1)} KB · {num(rows.length - headerIndex - 1)} data rows</span>
              </div>
              {book.names.length > 1 && (
                <select value={sheet} onChange={(e) => pickSheet(book.names, book.sheets, e.target.value)} aria-label="Sheet">
                  {book.names.map((n) => <option key={n}>{n}</option>)}
                </select>
              )}
              <button className="icon-btn" onClick={reset} aria-label="Remove file"><X size={18} /></button>
            </div>

            <section className="map-box">
              <div className="map-head">
                <h3>Match the columns</h3>
                <span className="muted small">
                  Detected automatically from the header row
                  <select className="inline-select" value={headerIndex} onChange={(e) => { const h = Number(e.target.value); setHeaderIndex(h); setMapping(guessMapping(rows[h] || [])) }}>
                    {rows.slice(0, 15).map((_, i) => <option key={i} value={i}>row {i + 1}</option>)}
                  </select>
                  . Fix any that are wrong.
                </span>
              </div>
              <div className="map-grid">
                {FIELDS.map((f) => (
                  <label key={f.key} className="map-field">
                    <span>{f.label}{f.required && <em>*</em>}</span>
                    <select value={mapping[f.key] ?? -1} onChange={(e) => setMapping({ ...mapping, [f.key]: Number(e.target.value) })}>
                      <option value={-1}>— Not in file —</option>
                      {Array.from({ length: width }, (_, i) => (
                        <option key={i} value={i}>{colName(i)}: {String(headers[i] ?? '').trim() || '(no header)'}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              {!canMap && <div className="alert alert-red"><TriangleAlert size={18} /> Choose the Date column and at least one amount column (Credited, Debited or Amount).</div>}
            </section>

            {canMap && (
              <>
                <div className="import-summary">
                  <div className="sum new"><CircleCheck size={18} /><b>{num(fresh.length)}</b> ready to import</div>
                  <div className="sum dup"><Copy size={18} /><b>{num(dups.length)}</b> duplicates (skipped)</div>
                  <div className="sum err"><TriangleAlert size={18} /><b>{num(errs.length)}</b> with problems (skipped)</div>
                  <div className="sum money">Credited <b className="c-green">{rupee(freshCredit)}</b> · Debited <b className="c-red">{rupee(freshDebit)}</b></div>
                </div>

                <div className="table-wrap preview">
                  <table className="data-table compact">
                    <thead>
                      <tr>
                        <th>Row</th><th>Status</th><th>Date</th><th>Payment Type</th><th>Remarks</th><th>Category</th><th>Type</th>
                        <th className="r">Credited (₹)</th><th className="r">Debited (₹)</th><th className="r">Balance (₹)</th><th>Reference</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.rows.slice(0, 100).map((r) => (
                        <tr key={r.line} className={r.status !== 'new' ? 'dim' : ''}>
                          <td className="muted">{r.line}</td>
                          <td>
                            <span className={`pill ${r.status === 'new' ? 'pill-green' : r.status === 'duplicate' ? 'pill-grey' : 'pill-red'}`} title={r.reason}>
                              {r.status === 'new' ? 'New' : r.status === 'duplicate' ? 'Duplicate' : 'Problem'}
                            </span>
                          </td>
                          {r.record ? (
                            <>
                              <td>{dmy(r.record.date)} <span className="muted small">{r.record.time !== '00:00:00' ? r.record.time.slice(0, 5) : ''}</span></td>
                              <td>{PAYMENT_TYPE_LABEL[r.record.paymentType]}</td>
                              <td className="desc">{r.record.remarks}</td>
                              <td>{r.record.category}</td>
                              <td><TypePill type={r.record.type} /></td>
                              <td className="r">{r.record.credit ? amount2(r.record.credit) : '–'}</td>
                              <td className="r">{r.record.debit ? amount2(r.record.debit) : '–'}</td>
                              <td className="r">{r.record.balance != null ? amount2(r.record.balance) : '–'}</td>
                              <td className="mono">{r.record.ref}</td>
                            </>
                          ) : (
                            <td colSpan={9} className="c-red">{r.reason}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {result.rows.length > 100 && <p className="muted small">Showing the first 100 of {num(result.rows.length)} rows.</p>}

                <div className="import-actions">
                  <p className="muted small"><Info size={14} /> Duplicates match an existing transaction with the same date, time, amounts and reference, so importing the same file twice never counts it twice.</p>
                  <button className="btn btn-green" disabled={!fresh.length || saving || status === 'error'} onClick={doImport}>
                    {saving ? <><LoaderCircle size={17} className="spin" /> Importing…</> : <><Upload size={17} /> Import {num(fresh.length)} transaction{fresh.length === 1 ? '' : 's'}</>}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {imports.length > 0 && (
        <div className="card">
          <div className="card-head"><div className="card-title"><div><h2>Recent imports</h2><p>Delete an import to remove every transaction it added.</p></div></div></div>
          <div className="table-wrap">
            <table className="data-table compact">
              <thead><tr><th>File</th><th>Type</th><th className="r">Transactions</th><th>Imported on</th><th /></tr></thead>
              <tbody>
                {imports.map((imp) => (
                  <tr key={imp.id}>
                    <td className="desc">{imp.fileName}</td>
                    <td>{imp.source === 'Paytm' ? 'Paytm Business' : 'Bank Statement'}</td>
                    <td className="r">{num(imp.count)}</td>
                    <td>{imp.createdAt?.toDate ? imp.createdAt.toDate().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Saving…'}</td>
                    <td className="r"><button className="link-btn danger" onClick={() => removeImport(imp)}><Trash2 size={14} /> Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

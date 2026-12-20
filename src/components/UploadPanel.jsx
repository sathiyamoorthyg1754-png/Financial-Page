import { useRef, useState } from 'react'
import { CloudUpload, Landmark, CircleCheck, Info, X } from 'lucide-react'
import { num } from '../utils/format.js'

const MAX_MB = 50
const STEPS = ['Upload File', 'Review & Map', 'Import Data']

// Front-end preview of an uploaded statement. The file is read in the browser
// only. Column mapping, duplicate checks and saving need the FastAPI backend
// (Phase 4), so nothing is imported into the records yet.
export default function UploadPanel() {
  const [source, setSource] = useState('Bank')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const inputRef = useRef(null)

  const reset = () => {
    setFile(null)
    setPreview(null)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  async function handle(f) {
    reset()
    if (!f) return
    const ext = f.name.split('.').pop().toLowerCase()
    if (!['xlsx', 'xls', 'csv', 'pdf'].includes(ext)) {
      setError('Unsupported file type. Use XLSX, XLS, CSV or PDF.')
      return
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`File is larger than ${MAX_MB} MB.`)
      return
    }
    setFile(f)
    if (ext === 'pdf') {
      setPreview({ pdf: true })
      return
    }
    try {
      const XLSX = await import('xlsx')
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, blankrows: false })
      setPreview({ sheet: wb.SheetNames[0], rows })
    } catch {
      setError('Could not read this file. Is it a valid Excel/CSV statement?')
    }
  }

  const step = !file ? 0 : 1
  const width = preview?.rows ? Math.min(12, Math.max(...preview.rows.slice(0, 30).map((r) => r.length))) : 0

  return (
    <div className="card upload">
      <div className="steps">
        {STEPS.map((s, i) => (
          <div key={s} className={`step ${i <= step ? 'done' : ''}`}>
            <span className="step-no">{i + 1}</span>
            <span>{s}</span>
          </div>
        ))}
      </div>

      <div className="source-cards">
        <button className={`source ${source === 'Bank' ? 'active' : ''}`} onClick={() => setSource('Bank')}>
          <Landmark size={30} />
          <div>
            <strong>Bank Statement</strong>
            <span>Upload your bank statement (PDF / Excel)</span>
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

      {!file && (
        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files[0]) }}
          onClick={() => inputRef.current?.click()}
        >
          <CloudUpload size={44} />
          <p>Drag and drop your {source === 'Bank' ? 'bank statement' : 'Paytm report'} here, or <u>browse</u></p>
          <small>Supported formats: XLSX, XLS, CSV, PDF · Max size: {MAX_MB} MB</small>
          <input ref={inputRef} type="file" hidden accept=".xlsx,.xls,.csv,.pdf" onChange={(e) => handle(e.target.files[0])} />
        </div>
      )}

      {error && <div className="alert alert-red">{error}</div>}

      {file && (
        <div className="file-row">
          <CircleCheck size={20} className="c-green" />
          <div>
            <strong>{file.name}</strong>
            <span>{source === 'Bank' ? 'Bank Statement' : 'Paytm Business'} · {(file.size / 1024).toFixed(1)} KB</span>
          </div>
          <button className="icon-btn" onClick={reset} aria-label="Remove file"><X size={18} /></button>
        </div>
      )}

      {preview?.pdf && (
        <div className="alert alert-blue">
          <Info size={18} /> PDF statements are read on the server. This preview will work once the backend
          (FastAPI + pdfplumber) is connected.
        </div>
      )}

      {preview?.rows && (
        <>
          <div className="alert alert-blue">
            <Info size={18} />
            Read <b>{num(preview.rows.length)}</b> rows from sheet “{preview.sheet}”. Showing the first 20 raw rows.
            Column mapping, duplicate checks and import will be enabled when the backend is connected.
          </div>
          <div className="table-wrap preview">
            <table className="data-table">
              <tbody>
                {preview.rows.slice(0, 20).map((r, i) => (
                  <tr key={i}>
                    <td className="muted">{i + 1}</td>
                    {Array.from({ length: width }, (_, c) => (
                      <td key={c}>{r[c] ?? ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

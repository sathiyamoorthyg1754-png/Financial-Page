import { useRef, useState } from 'react'
import { ArrowUp, ArrowDown, Landmark, Info } from 'lucide-react'
import { dMonY } from '../utils/format.js'

export function KpiCard({ tone = 'green', icon: Icon, label, value, change, changeLabel, invert = false, sub }) {
  // invert: for expenses, a rise is shown in red
  let cls = ''
  if (change != null) {
    const up = change >= 0
    cls = up !== invert ? 'up' : 'down'
  }
  return (
    <div className={`kpi tone-${tone}`}>
      <div className="kpi-icon">
        <Icon size={22} />
      </div>
      <div className="kpi-body">
        <span className="kpi-label">{label}</span>
        <strong className="kpi-value">{value}</strong>
        {sub && <span className="kpi-sub">{sub}</span>}
        {change != null && (
          <span className={`kpi-change ${cls}`}>
            {change >= 0 ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
            {changeLabel}
          </span>
        )}
      </div>
    </div>
  )
}

export function Segmented({ options, value, onChange, size }) {
  return (
    <div className={`segmented ${size || ''}`}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value
        const l = typeof o === 'string' ? o : o.label
        return (
          <button key={v} className={`seg ${value === v ? 'active' : ''} seg-${v}`} onClick={() => onChange(v)}>
            {l}
          </button>
        )
      })}
    </div>
  )
}

export function Field({ label, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}</span>
      {children}
    </label>
  )
}

export function PaymentType({ type }) {
  if (type === 'Paytm')
    return (
      <span className="pay pay-paytm">
        <b>pay</b><i>tm</i> <small>Business</small>
      </span>
    )
  if (type === 'UPI')
    return (
      <span className="pay pay-upi">
        UPI<span className="upi-arrow">▶</span>
      </span>
    )
  return (
    <span className="pay pay-bank">
      <Landmark size={15} /> Others (Bank)
    </span>
  )
}

const CATEGORY_TONE = {
  Sales: 'green',
  'Stock Purchase': 'orange',
  Settlement: 'blue',
  Rent: 'purple',
  Salary: 'pink',
  Utilities: 'violet',
  Marketing: 'teal',
  Charges: 'grey',
  Others: 'grey',
}

export function CategoryPill({ category }) {
  return <span className={`pill pill-${CATEGORY_TONE[category] || 'grey'}`}>{category}</span>
}

export function TypePill({ type }) {
  const tone = type === 'Income' ? 'green' : type === 'Expense' ? 'red' : 'blue'
  return <span className={`pill pill-${tone} pill-outline`}>{type}</span>
}

export function Card({ title, icon: Icon, subtitle, actions, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          <div className="card-title">
            {Icon && (
              <span className="card-icon">
                <Icon size={20} />
              </span>
            )}
            <div>
              <h2>{title}</h2>
              {subtitle && <p>{subtitle}</p>}
            </div>
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

const groupIN = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

// Number box that shows Indian digit grouping (1,50,00,000) while not being
// edited, and plain digits while focused.
export function NumInput({ value, onChange, prefix, suffix }) {
  const [draft, setDraft] = useState(null)
  const shown = draft ?? (Number.isFinite(value) ? groupIN.format(value) : '')
  return (
    <div className="num-input">
      {prefix && <span className="affix">{prefix}</span>}
      <input
        type="text"
        inputMode="decimal"
        value={shown}
        onFocus={() => setDraft(Number.isFinite(value) ? String(value) : '')}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^0-9.-]/g, '')
          setDraft(raw)
          const n = Number(raw)
          onChange(raw === '' || raw === '-' || Number.isNaN(n) ? 0 : n)
        }}
      />
      {suffix && <span className="affix">{suffix}</span>}
    </div>
  )
}

export function Hint({ text }) {
  return (
    <span className="hint" title={text} aria-label={text}>
      <Info size={14} />
    </span>
  )
}

// Date box that always reads "01 Apr 2026", whatever the browser's locale.
// The native picker still opens on click.
export function DateField({ value, min, max, onChange, label }) {
  const ref = useRef(null)
  const open = () => {
    const el = ref.current
    if (!el) return
    try { el.showPicker() } catch { el.focus(); el.click() }
  }
  return (
    <button type="button" className="date-field" onClick={open} aria-label={`${label}: ${dMonY(value)}`}>
      {dMonY(value)}
      <input
        ref={ref}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        min={min}
        max={max}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
    </button>
  )
}

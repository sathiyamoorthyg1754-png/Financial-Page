import { Link } from 'react-router-dom'
import { LayoutDashboard, FileText, Calculator, ArrowRight, Coins, TrendingUp, Percent, Upload } from 'lucide-react'
import { latestDataFy, fyDisplay, RECORDS } from '../data/records.js'
import { useRecords } from '../data/store.jsx'
import { filterRecords, summarize } from '../utils/finance.js'
import { rupeeShort, pct } from '../utils/format.js'
import { useAuth, profileOf } from '../auth.jsx'

const MODULES = [
  {
    to: '/dashboard', icon: LayoutDashboard, tone: 'green', title: 'Dashboard',
    text: 'Revenue, expenses, profit, YoY growth and monthly trends at a glance.',
  },
  {
    to: '/statements', icon: FileText, tone: 'blue', title: 'Statements',
    text: 'Upload Bank & Paytm statements, then search, filter and export transactions.',
  },
  {
    to: '/calculator', icon: Calculator, tone: 'purple', title: 'Calculator',
    text: 'Estimate profit, project next year, find break-even and target sales.',
  },
]

export default function Home() {
  const { user } = useAuth()
  const firstName = profileOf(user).name.split(' ')[0]
  useRecords() // re-render when data changes
  const homeFy = latestDataFy()
  const s = summarize(filterRecords({ fy: homeFy }))
  return (
    <div className="page">
      <section className="welcome card">
        <div>
          <h2>Welcome back, {firstName} 👋</h2>
          <p>Here is how your business did in FY {fyDisplay(homeFy)}. Pick a module to dig in.</p>
        </div>
        <div className="welcome-stats">
          <div><Coins size={18} /><span>Revenue</span><strong>{rupeeShort(s.revenue)}</strong></div>
          <div><TrendingUp size={18} /><span>Net Profit</span><strong>{rupeeShort(s.netProfit)}</strong></div>
          <div><Percent size={18} /><span>Margin</span><strong>{pct(s.margin)}</strong></div>
        </div>
      </section>

      <div className="module-grid">
        {MODULES.map(({ to, icon: Icon, tone, title, text }) => (
          <Link key={to} to={to} className={`module card tone-${tone}`}>
            <span className="module-icon"><Icon size={30} /></span>
            <h3>{title}</h3>
            <p>{text}</p>
            <span className="module-go">Open {title} <ArrowRight size={16} /></span>
          </Link>
        ))}
      </div>

      {RECORDS.length === 0 && (
        <div className="card get-started">
          <span className="module-icon tone-blue"><Upload size={26} /></span>
          <div>
            <h3>Start by adding your statements</h3>
            <p>Your account is empty, so all figures show ₹0. Upload a bank statement or Paytm Business report to see your numbers here.</p>
          </div>
          <Link to="/statements" state={{ tab: 'upload' }} className="btn btn-green">Upload Statement <ArrowRight size={16} /></Link>
        </div>
      )}
    </div>
  )
}

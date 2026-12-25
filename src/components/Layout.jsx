import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  House, LayoutDashboard, FileText, Calculator, User, LogOut, Bell, Menu, ChevronDown,
} from 'lucide-react'
import { APP_USER } from '../config.js'
import { useAuth, profileOf } from '../auth.jsx'
import { useRecords } from '../data/store.jsx'

const NAV = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/statements', label: 'Statements', icon: FileText },
  { to: '/calculator', label: 'Calculator', icon: Calculator },
]

const TITLES = {
  '/': { title: 'Home', sub: 'Welcome to your business finance workspace' },
  '/dashboard': { title: 'Dashboard', sub: 'Business Performance Overview' },
  '/statements': { title: 'Statements', crumb: 'Transaction Records' },
  '/calculator': { title: 'Calculator', sub: 'Business Estimation, Margin Analysis & Projections' },
  '/account': { title: 'Account', sub: 'Profile & preferences' },
}

export function LogoMark({ size = 34 }) {
  return (
      <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
        <rect x="3" y="18" width="5" height="11" rx="1.5" fill="#2dd4bf" />
        <rect x="11" y="13" width="5" height="16" rx="1.5" fill="#22c55e" />
        <rect x="19" y="8" width="5" height="21" rx="1.5" fill="#38bdf8" />
        <path d="M3 14 L12 8 L18 11 L28 3" stroke="#5eead4" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M23 3 h5 v5" stroke="#5eead4" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </svg>
  )
}

function Logo() {
  return (
    <div className="logo">
      <LogoMark />
      <span>Business<br />Finance Hub</span>
    </div>
  )
}

export default function Layout() {
  const [open, setOpen] = useState(false) // mobile drawer
  // Desktop starts as a slim icon rail; the menu button expands it.
  const [collapsed, setCollapsed] = useState(true)
  const { pathname } = useLocation()
  const { user, signOut } = useAuth()
  const data = useRecords()
  const t = TITLES[pathname] || TITLES['/']

  const toggle = () => {
    if (window.matchMedia('(max-width: 900px)').matches) setOpen((o) => !o)
    else setCollapsed((c) => !c)
  }

  return (
    <div className={`app ${collapsed ? 'collapsed' : ''}`}>
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Logo />
        <nav>
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-item" title={label} onClick={() => setOpen(false)}>
              <Icon size={20} />
              <span>{label}</span>
            </NavLink>
          ))}
          <div className="nav-sep" />
          <NavLink to="/account" className="nav-item" title="Account" onClick={() => setOpen(false)}>
            <User size={20} />
            <span>Account</span>
          </NavLink>
          <button className="nav-item" title="Sign Out" onClick={signOut}>
            <LogOut size={20} />
            <span>Sign Out</span>
          </button>
        </nav>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <main className="main">
        <header className="topbar">
          <button className="icon-btn" onClick={toggle} aria-label="Toggle menu">
            <Menu size={22} />
          </button>
          <div className="title">
            {t.crumb ? (
              <h1>
                <u>{t.title}</u> <span className="crumb">/ {t.crumb}</span>
              </h1>
            ) : (
              <>
                <h1>{t.title}</h1>
                {t.sub && <p>{t.sub}</p>}
              </>
            )}
          </div>
          <div className="topbar-right">
            <button className="icon-btn bell" aria-label="Notifications">
              <Bell size={20} />
              <i className="dot" />
            </button>
            <UserMenu user={user} onSignOut={signOut} />
          </div>
        </header>
        <div className="content">
          {data.status === 'loading' ? (
            <div className="content-loading"><span className="spinner" /> Loading your data…</div>
          ) : (
            <>
              {data.status === 'error' && <div className="alert alert-red db-alert">{data.error}</div>}
              <Outlet />
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export function Avatar({ user, big }) {
  const p = profileOf(user)
  const [broken, setBroken] = useState(false)
  return p.photo && !broken ? (
    <img className={`avatar ${big ? 'big' : ''}`} src={p.photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
  ) : (
    <div className={`avatar ${big ? 'big' : ''}`}>{p.initials}</div>
  )
}

function UserMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const p = profileOf(user)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  return (
    <div className="user-wrap" ref={ref}>
      <button className="user" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Avatar user={user} />
        <div className="user-meta">
          <strong>{p.name}</strong>
          <span>{APP_USER.role}</span>
        </div>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="user-menu" role="menu">
          <div className="user-menu-head">
            <strong>{p.name}</strong>
            <span>{p.email}</span>
          </div>
          <Link to="/account" className="user-menu-item" onClick={() => setOpen(false)}>
            <User size={16} /> Account
          </Link>
          <button className="user-menu-item danger" onClick={onSignOut}>
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      )}
    </div>
  )
}

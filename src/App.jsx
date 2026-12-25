import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Layout, { LogoMark } from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Statements from './pages/Statements.jsx'
import Calculator from './pages/Calculator.jsx'
import Account from './pages/Account.jsx'
import Login from './pages/Login.jsx'
import { AuthProvider, useAuth } from './auth.jsx'
import { RecordsProvider } from './data/store.jsx'

function Splash() {
  return (
    <div className="splash">
      <LogoMark size={46} />
      <span className="spinner" />
    </div>
  )
}

// Pages inside the app need a signed-in user.
function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Splash />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

function LoginRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Splash />
  if (user) return <Navigate to={location.state?.from || '/'} replace />
  return <Login />
}

export default function App() {
  return (
    <AuthProvider>
      <RecordsProvider>
      <BrowserRouter>
        <Routes>
          <Route path="login" element={<LoginRoute />} />
          <Route element={<RequireAuth><Layout /></RequireAuth>}>
            <Route index element={<Home />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="statements" element={<Statements />} />
            <Route path="calculator" element={<Calculator />} />
            <Route path="account" element={<Account />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
      </RecordsProvider>
    </AuthProvider>
  )
}

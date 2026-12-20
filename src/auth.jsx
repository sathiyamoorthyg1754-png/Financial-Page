import { createContext, useContext, useEffect, useState } from 'react'
import {
  onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut as fbSignOut,
} from 'firebase/auth'
import { auth, googleProvider } from './firebase.js'
import { ALLOWED_EMAILS } from './config.js'

const AuthContext = createContext(null)

const isAllowed = (email) =>
  ALLOWED_EMAILS.length === 0 || ALLOWED_EMAILS.map((e) => e.toLowerCase()).includes((email || '').toLowerCase())

const MESSAGES = {
  'auth/popup-closed-by-user': 'Sign-in window was closed before finishing.',
  'auth/cancelled-popup-request': 'Sign-in window was closed before finishing.',
  'auth/network-request-failed': 'No internet connection. Check your network and try again.',
  'auth/unauthorized-domain': 'This website address is not allowed in Firebase. Add it under Authentication → Settings → Authorized domains.',
  'auth/operation-not-allowed': 'Google sign-in is not turned on in Firebase. Enable it under Authentication → Sign-in method.',
  'auth/too-many-requests': 'Too many attempts. Please wait a minute and try again.',
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined = still checking
  const [error, setError] = useState('')

  useEffect(() => {
    // Finish a redirect sign-in, if one was used as a popup fallback.
    getRedirectResult(auth).catch((e) => setError(MESSAGES[e.code] || e.message))

    return onAuthStateChanged(auth, async (u) => {
      if (u && !isAllowed(u.email)) {
        await fbSignOut(auth)
        setError(`${u.email} is not allowed to use this app. Sign in with the owner's Google account.`)
        setUser(null)
        return
      }
      setUser(u)
    })
  }, [])

  async function signInWithGoogle() {
    setError('')
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (e) {
      if (e.code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, googleProvider)
        return
      }
      setError(MESSAGES[e.code] || e.message)
    }
  }

  const signOut = () => fbSignOut(auth)

  return (
    <AuthContext.Provider value={{ user, loading: user === undefined, error, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}

// Name / initials / photo for the signed-in user.
export function profileOf(user) {
  const name = user?.displayName || user?.email?.split('@')[0] || 'User'
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return { name, initials, email: user?.email || '', photo: user?.photoURL || null }
}

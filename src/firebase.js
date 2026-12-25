import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'
import { getAnalytics, isSupported } from 'firebase/analytics'

// Firebase web config. These values identify the project; they are not secrets.
// Access is controlled by Firebase Auth settings (authorised domains, sign-in
// providers) and, once data lives in Firebase, by security rules.
const firebaseConfig = {
  apiKey: 'AIzaSyBLhdUDoFpVvoHtToxGHeWHsovhbv2G_Dw',
  authDomain: 'finance-management-c0612.firebaseapp.com',
  projectId: 'finance-management-c0612',
  storageBucket: 'finance-management-c0612.firebasestorage.app',
  messagingSenderId: '318622932946',
  appId: '1:318622932946:web:04dab4247bdefc83d8b20b',
  measurementId: 'G-9S47QYCVFF',
}

export const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)

// Firestore keeps a local copy in the browser, so reopening the app reads from
// the cache and only fetches what changed.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

// Analytics only where the browser supports it (not in private mode, etc.).
isSupported()
  .then((ok) => ok && getAnalytics(app))
  .catch(() => {})

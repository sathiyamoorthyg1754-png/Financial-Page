// Loads the signed-in user's transactions from Firestore and saves imports.
// Data path: users/{uid}/transactions/{id} and users/{uid}/imports/{batchId}
// (see firestore.rules: each user can only read and write their own data).

import { createContext, useContext, useEffect, useState } from 'react'
import {
  collection, doc, onSnapshot, query, where, getDocs, writeBatch, serverTimestamp, orderBy,
} from 'firebase/firestore'
import { db } from '../firebase.js'
import { useAuth } from '../auth.jsx'
import { setRecords } from './records.js'

const RecordsContext = createContext(null)
const CHUNK = 450 // Firestore allows 500 writes per batch

export function friendlyDbError(e) {
  const code = e?.code || ''
  if (code === 'permission-denied')
    return 'The cloud database refused access. In Firebase Console → Firestore Database → Rules, publish the rules from firestore.rules in the project folder.'
  if (code === 'unavailable')
    return 'Cannot reach the cloud database. Check your internet connection and try again.'
  if (code === 'failed-precondition' || code === 'not-found')
    return 'The cloud database is not set up. In Firebase Console, open Firestore Database and create it.'
  if (code === 'resource-exhausted')
    return 'Firebase free daily limit reached. Try again tomorrow or upgrade the Firebase plan.'
  return e?.message || 'Something went wrong with the cloud database.'
}

export function RecordsProvider({ children }) {
  const { user } = useAuth()
  const [state, setState] = useState({ status: 'loading', error: '', version: 0, imports: [] })

  useEffect(() => {
    if (!user) return undefined
    setState((s) => ({ ...s, status: 'loading', error: '' }))
    const base = collection(db, 'users', user.uid, 'transactions')
    const stopTx = onSnapshot(
      base,
      (snap) => {
        setRecords(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
        setState((s) => ({ ...s, status: 'ready', error: '', version: s.version + 1 }))
      },
      (e) => {
        setRecords([])
        setState((s) => ({ ...s, status: 'error', error: friendlyDbError(e), version: s.version + 1 }))
      },
    )
    const stopImports = onSnapshot(
      query(collection(db, 'users', user.uid, 'imports'), orderBy('createdAt', 'desc')),
      (snap) => setState((s) => ({ ...s, imports: snap.docs.map((d) => ({ id: d.id, ...d.data() })) })),
      () => {},
    )
    return () => {
      stopTx()
      stopImports()
      setRecords([])
    }
  }, [user])

  // Save new records as one import batch. Returns the batch id.
  async function importRecords(records, meta) {
    const importRef = doc(collection(db, 'users', user.uid, 'imports'))
    const txCol = collection(db, 'users', user.uid, 'transactions')
    for (let i = 0; i < records.length; i += CHUNK) {
      const batch = writeBatch(db)
      for (const r of records.slice(i, i + CHUNK)) {
        batch.set(doc(txCol), { ...r, batchId: importRef.id, sourceFile: meta.fileName, importedAt: serverTimestamp() })
      }
      if (i + CHUNK >= records.length) {
        batch.set(importRef, { ...meta, count: records.length, createdAt: serverTimestamp() })
      }
      await batch.commit()
    }
    return importRef.id
  }

  // Remove every transaction that came from one import, then the import itself.
  async function deleteImport(batchId) {
    const txCol = collection(db, 'users', user.uid, 'transactions')
    const snap = await getDocs(query(txCol, where('batchId', '==', batchId)))
    const docs = snap.docs
    for (let i = 0; i < docs.length; i += CHUNK) {
      const batch = writeBatch(db)
      docs.slice(i, i + CHUNK).forEach((d) => batch.delete(d.ref))
      if (i + CHUNK >= docs.length) batch.delete(doc(db, 'users', user.uid, 'imports', batchId))
      await batch.commit()
    }
    if (!docs.length) {
      const batch = writeBatch(db)
      batch.delete(doc(db, 'users', user.uid, 'imports', batchId))
      await batch.commit()
    }
  }

  return (
    <RecordsContext.Provider value={{ ...state, importRecords, deleteImport }}>
      {children}
    </RecordsContext.Provider>
  )
}

export function useRecords() {
  return useContext(RecordsContext)
}

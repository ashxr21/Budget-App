import { useSyncExternalStore } from 'react'
import { Button } from './ui.jsx'
import { resolveConflict, syncNow, syncState } from '../services/sync.js'
import { store } from '../services/store.js'

const MESSAGES = {
  syncing: 'Syncing…',
  synced: 'All changes synced',
  offline: 'Offline. Changes are saved on this device.',
  expired: 'Sign out and sign in again to sync. Your changes are kept.',
}

export default function SyncBar() {
  const { status, conflict } = useSyncExternalStore(syncState.subscribe, syncState.get)

  if (store.session?.local) {
    return <p className="mb-3 text-center text-xs text-slate-400">Saved on this device only</p>
  }
  if (conflict) {
    return (
      <div role="alert" className="mb-3 space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        <p>Another device changed your data. Which copy do you want to keep? The other one is discarded.</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => resolveConflict('mine')}>This device</Button>
          <Button variant="secondary" onClick={() => resolveConflict('server')}>Other device</Button>
        </div>
      </div>
    )
  }
  return (
    <p data-testid="sync-status" className={`mb-3 text-center text-xs ${status === 'offline' || status === 'expired' ? 'font-semibold text-amber-700' : 'text-slate-400'}`}>
      {MESSAGES[status]}
      {status === 'offline' && (
        <button type="button" className="ml-2 text-teal-600 underline" onClick={() => syncNow()}>Retry</button>
      )}
    </p>
  )
}

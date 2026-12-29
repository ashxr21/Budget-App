// Sends this device's changes to the Python server and fetches changes from other devices.
import { store } from './store.js'

export async function request(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(store.session?.token && { Authorization: `Bearer ${store.session.token}` }),
      },
      body: body && JSON.stringify(body),
    })
  } catch {
    throw Object.assign(new Error('Can’t reach the server. Check your connection.'), { offline: true })
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    const message = data?.error ?? 'Can’t reach the server. Is the Python backend running?'
    throw Object.assign(new Error(message), { status: res.status, data, offline: !data })
  }
  return data
}

let state = { status: 'idle', conflict: null }
const listeners = new Set()
const set = (next) => {
  state = { ...state, ...next }
  listeners.forEach((fn) => fn())
}
export const syncState = {
  get: () => state,
  subscribe: (fn) => {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
  reset: () => set({ status: 'idle', conflict: null }),
}

let running = null

export function syncNow() {
  if (!store.session?.token || !store.record || state.conflict) return Promise.resolve()
  running ??= run().finally(() => {
    running = null
  })
  return running
}

async function run() {
  const record = store.record
  // Ignore replies that arrive after the user signed out or switched accounts.
  const stale = () => store.record !== record
  try {
    set({ status: 'syncing' })
    // Loop in case something changes while a request is in flight.
    while (record.dirty) {
      const rev = record.rev
      const sent = JSON.stringify(record.db)
      try {
        const { version } = await request('/state', { method: 'PUT', body: { base_version: record.version, state: JSON.parse(sent) } })
        if (stale()) return
        record.version = version
        record.dirty = record.rev !== rev
        store.persist()
      } catch (error) {
        if (error.status !== 409 || stale()) throw error
        // Same content means an earlier save worked but its reply was lost.
        if (JSON.stringify(error.data.state) === JSON.stringify(record.db)) store.adopt(error.data.state, error.data.version)
        else return set({ status: 'conflict', conflict: error.data })
      }
    }
    const remote = await request('/state')
    if (stale()) return
    if (!record.dirty && remote.state && remote.version > record.version) store.adopt(remote.state, remote.version)
    set({ status: 'synced' })
  } catch (error) {
    if (!stale()) set({ status: error.status === 401 ? 'expired' : 'offline' })
  }
}

/** Both this device and another one changed the data: the user picks which to keep. */
export function resolveConflict(choice) {
  const { conflict } = state
  if (!conflict) return
  set({ conflict: null })
  if (choice === 'server') store.adopt(conflict.state, conflict.version)
  else {
    store.record.version = conflict.version
    store.persist()
  }
  syncNow()
}

// Keeps your data on this device (localStorage), so the app works with no connection.
const SESSION = 'pocket:session'
const dataKey = (owner) => `pocket:data:${owner}`

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error('This device could not save your data. Check storage space and private browsing.')
  }
}

const listeners = new Set()
const emit = (reason) => listeners.forEach((fn) => fn(reason))

export const store = {
  session: read(SESSION), // { local: true } or { token, email, name }
  record: null, // { db, version, dirty, rev }
  owner: null,

  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },

  open(owner, makeDb) {
    this.owner = owner
    this.record = read(dataKey(owner)) ?? { db: makeDb(), version: 0, dirty: false, rev: 0 }
    this.persist()
  },

  persist() {
    write(dataKey(this.owner), this.record)
  },

  /** Call after every change the user makes. */
  save() {
    this.record.dirty = true
    this.record.rev += 1
    this.persist()
    emit('local')
  },

  /** Replace this device's copy with the server's copy. */
  adopt(db, version) {
    Object.assign(this.record, { db, version, dirty: false })
    this.persist()
    emit('remote')
  },

  setSession(session) {
    this.session = session
    if (session) write(SESSION, session)
    else localStorage.removeItem(SESSION)
  },

  close() {
    // Remove a synced account copy on sign out. Unsynced changes are kept for next time.
    if (this.session?.token && this.record && !this.record.dirty) localStorage.removeItem(dataKey(this.owner))
    this.setSession(null)
    this.record = null
    this.owner = null
  },
}

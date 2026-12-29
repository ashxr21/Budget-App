/**
 * The data layer the UI talks to. Everything is read from and saved to this device first,
 * so it works offline; sync.js then sends changes to the Python backend.
 * Money is integer cents; months are 'YYYY-MM'; dates are 'YYYY-MM-DD'.
 */
import * as seed from '../data/mockData.js'
import { budgetSummary, expenseStatus, groupNet, memberBalances, myShare, recentActivity } from './calculations.js'
import { toDateKey, toMonthKey } from '../utils/format.js'
import { store } from './store.js'
import { request, syncNow, syncState } from './sync.js'

const { ME } = seed
const db = () => store.record.db
const save = () => store.save()

const sampleData = () => structuredClone({
  user: seed.user,
  settings: seed.settings,
  categories: seed.categories,
  expenses: seed.expenses,
  groups: seed.groups,
  groupExpenses: seed.groupExpenses,
})

/** New accounts start with the default categories and no transactions. */
const emptyData = (name, email) => ({
  ...sampleData(),
  user: { id: ME, name, email, phone: '' },
  settings: { ...structuredClone(seed.settings), payment_handles: { venmo: '', cashapp: '', gcash: '' } },
  expenses: [],
  groups: [],
  groupExpenses: [],
})

let nextId = 1
const newId = (prefix) => `${prefix}_${Date.now()}_${nextId++}`
const respond = (data) => Promise.resolve(structuredClone(data))
const findGroup = (id) => {
  const group = db().groups.find((g) => g.id === id)
  if (!group) throw new Error('Group not found')
  return group
}

/* ---------- Sign in ---------- */

/** Reopens the last session, even with no connection. */
export function restoreSession() {
  const session = store.session
  if (!session) return null
  if (session.local) store.open('local', sampleData)
  else store.open(session.email, () => emptyData(session.name, session.email))
  return session
}

async function start(session, isNew) {
  syncState.reset()
  store.setSession(session)
  store.open(session.email, () => emptyData(session.name, session.email))
  if (isNew) save()
  await syncNow()
  return session
}

export async function signIn({ email, password }) {
  return start(await request('/auth/login', { method: 'POST', body: { email, password } }), false)
}

export async function signUp({ name, email, password }) {
  return start(await request('/auth/register', { method: 'POST', body: { name, email, password } }), true)
}

/** No account: sample data that stays on this device only. */
export async function useThisDeviceOnly() {
  syncState.reset()
  store.setSession({ local: true })
  store.open('local', sampleData)
  return store.session
}

export async function signOut() {
  await syncNow()
  store.close()
  syncState.reset()
}

export async function changePassword({ current, next }) {
  if (!store.session?.token) throw new Error('Create an account to set a password.')
  return request('/password', { method: 'PUT', body: { current, next } })
}

/* ---------- Profile and settings ---------- */

export async function getProfile() {
  return respond({ user: db().user, settings: db().settings, local: !!store.session?.local })
}

export async function updateProfile(changes) {
  Object.assign(db().user, changes)
  save()
  return respond(db().user)
}

export async function updateSettings(changes) {
  Object.assign(db().settings, changes)
  save()
  return respond(db().settings)
}

/* ---------- Budgets and expenses ---------- */

export async function getDashboard() {
  return respond({
    summary: budgetSummary(db(), toMonthKey(new Date())),
    activity: recentActivity(db()),
    owed_groups: db().groups
      .map((g) => ({ group_id: g.id, name: g.name, net_cents: groupNet(db(), g.id) }))
      .filter((g) => g.net_cents < 0),
  })
}

export async function getBudgets(month) {
  return respond(budgetSummary(db(), month))
}

export async function logExpense({ title, amount_cents, category_id, date }) {
  const row = { id: newId('e'), title, amount_cents, category_id, date, created_at: Date.now() }
  db().expenses.push(row)
  save()
  return respond(row)
}

export async function createCategory(category) {
  if (db().categories.some((c) => c.name.toLowerCase() === category.name.toLowerCase())) {
    throw new Error('You already have a category with that name.')
  }
  const row = { id: newId('c'), ...category }
  db().categories.push(row)
  save()
  return respond(row)
}

/* ---------- Groups and splits ---------- */

export async function getGroups() {
  return respond(db().groups)
}

export async function createGroup({ name, member_names }) {
  const group = {
    id: newId('g'),
    name,
    members: [{ id: ME, name: 'You' }, ...member_names.map((n) => ({ id: newId('m'), name: n }))],
  }
  db().groups.push(group)
  save()
  return respond(group)
}

export async function getGroupSplits(groupId) {
  // Falls back to the first group; a new account has none.
  const group = db().groups.find((g) => g.id === groupId) ?? db().groups[0]
  if (!group) return respond({ group: null })
  groupId = group.id
  const rows = db().groupExpenses.filter((e) => e.group_id === groupId)
  const pending = rows
    .flatMap((e) => e.shares.filter((s) => s.status === 'pending' && (e.paid_by === ME || s.member_id === ME)))
    .reduce((total, s) => total + s.amount_cents, 0)

  return respond({
    group,
    net_cents: groupNet(db(), groupId),
    overall_net_cents: db().groups.reduce((total, g) => total + groupNet(db(), g.id), 0),
    pending_cents: pending,
    balances: memberBalances(db(), groupId),
    expenses: rows
      .map((e) => ({
        ...e,
        paid_by_name: group.members.find((m) => m.id === e.paid_by)?.name,
        my_share_cents: myShare(e),
        status: expenseStatus(e),
      }))
      .sort((a, b) => b.date.localeCompare(a.date) || (b.created_at ?? 0) - (a.created_at ?? 0)),
  })
}

export async function createSplit(groupId, { title, total_cents, paid_by, category_id, shares }) {
  findGroup(groupId)
  if (shares.reduce((t, s) => t + s.amount_cents, 0) !== total_cents) {
    throw new Error('Shares must add up to the total.')
  }
  const row = {
    id: newId('s'), group_id: groupId, title, total_cents, paid_by, category_id,
    date: toDateKey(new Date()), created_at: Date.now(),
    shares: shares.map((s) => ({ ...s, status: s.member_id === paid_by ? 'settled' : 'unpaid' })),
  }
  db().groupExpenses.push(row)
  save()
  return respond(row)
}

/**
 * Settles the whole balance between you and one member.
 * If you paid them, the shares become 'pending' until confirmed.
 * If they paid you, you are confirming receipt, so they become 'settled'.
 */
export async function settleSplit(groupId, { member_id, method }) {
  const balance = memberBalances(db(), groupId).find((b) => b.member_id === member_id)
  if (!balance?.net_cents) throw new Error('Nothing to settle with this person.')
  const status = balance.net_cents < 0 ? 'pending' : 'settled'
  for (const e of db().groupExpenses.filter((row) => row.group_id === groupId)) {
    for (const s of e.shares) {
      const between = (e.paid_by === ME && s.member_id === member_id) || (e.paid_by === member_id && s.member_id === ME)
      if (between && s.status === 'unpaid') s.status = status
    }
  }
  save()
  return respond({ amount_cents: Math.abs(balance.net_cents), method, status })
}

export async function confirmSettlement(splitId) {
  const row = db().groupExpenses.find((e) => e.id === splitId)
  row?.shares.forEach((s) => {
    if (s.status === 'pending') s.status = 'settled'
  })
  save()
  return respond({ ok: true })
}

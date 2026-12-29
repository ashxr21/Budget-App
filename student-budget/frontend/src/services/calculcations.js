// Pure functions that stand in for backend logic. Port these to Python, then delete this file.
// Rules:
//  - Spending = personal expenses + YOUR share of group expenses (whoever paid).
//  - Settle-ups move money between friends and do not count as spending.
//  - Balances count only 'unpaid' shares. 'pending' is reported separately.
import { ME } from '../data/mockData.js'
import { shiftMonth, toMonthKey } from '../utils/format.js'

const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0)
export const myShare = (e) => e.shares.find((s) => s.member_id === ME)?.amount_cents ?? 0

/** One flat ledger of everything that counts against your budget. */
export function spendingEntries(db) {
  const personal = db.expenses.map((e) => ({ ...e, kind: 'personal' }))
  const shared = db.groupExpenses
    .filter((e) => myShare(e) > 0)
    .map((e) => ({
      id: e.id, title: e.title, date: e.date, category_id: e.category_id, kind: 'split',
      amount_cents: myShare(e),
      group_name: db.groups.find((g) => g.id === e.group_id)?.name,
    }))
  return [...personal, ...shared]
}

const spentIn = (entries, month) =>
  sum(entries.filter((e) => e.date.startsWith(month)), (e) => e.amount_cents)

/** Unspent money carried into `month` when the monthly reset is turned off. */
function rolloverInto(db, entries, month) {
  if (db.settings.reset_on_first || entries.length === 0) return 0
  let cursor = entries.map((e) => e.date.slice(0, 7)).sort()[0]
  let carry = 0
  // Never roll forward past the current month: future spending is unknown.
  const end = month < toMonthKey(new Date()) ? month : toMonthKey(new Date())
  while (cursor < end) {
    carry = Math.max(0, carry + db.settings.monthly_cap_cents - spentIn(entries, cursor))
    cursor = shiftMonth(cursor, 1)
  }
  return carry
}

export function budgetSummary(db, month, today = new Date()) {
  const entries = spendingEntries(db)
  const current = toMonthKey(today)
  const [y, m] = month.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()
  // Today counts as a remaining day.
  const daysRemaining = month < current ? 0 : month > current ? daysInMonth : daysInMonth - today.getDate() + 1

  const spent = spentIn(entries, month)
  const rollover = rolloverInto(db, entries, month)
  const limit = db.settings.monthly_cap_cents + rollover
  const remaining = limit - spent

  const categories = db.categories.map((c) => {
    const used = sum(
      entries.filter((e) => e.category_id === c.id && e.date.startsWith(month)),
      (e) => e.amount_cents,
    )
    return { ...c, spent_cents: used, remaining_cents: c.limit_cents - used }
  })

  return {
    month,
    limit_cents: limit,
    rollover_cents: rollover,
    spent_cents: spent,
    remaining_cents: remaining,
    days_remaining: daysRemaining,
    daily_allowance_cents: daysRemaining ? Math.max(0, Math.floor(remaining / daysRemaining)) : 0,
    allocated_cents: sum(db.categories, (c) => c.limit_cents),
    categories,
  }
}

export function recentActivity(db, limit = 6) {
  // Newest date first; for the same date, newest addition first.
  return spendingEntries(db)
    .map((e, order) => ({ ...e, order }))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.created_at ?? 0) - (a.created_at ?? 0) || a.order - b.order)
    .slice(0, limit)
}

/** Positive net = they owe you. Negative net = you owe them. */
export function memberBalances(db, groupId) {
  const group = db.groups.find((g) => g.id === groupId)
  const rows = db.groupExpenses.filter((e) => e.group_id === groupId)
  return group.members
    .filter((member) => member.id !== ME)
    .map((member) => {
      let net = 0
      for (const e of rows) {
        for (const s of e.shares) {
          if (s.status !== 'unpaid') continue
          if (e.paid_by === ME && s.member_id === member.id) net += s.amount_cents
          if (e.paid_by === member.id && s.member_id === ME) net -= s.amount_cents
        }
      }
      return { member_id: member.id, name: member.name, net_cents: net }
    })
}

export const groupNet = (db, groupId) => sum(memberBalances(db, groupId), (b) => b.net_cents)

export function expenseStatus(e) {
  const relevant = e.shares.filter((s) =>
    e.paid_by === ME ? s.member_id !== ME : s.member_id === ME,
  )
  if (relevant.length === 0) return e.paid_by === ME ? 'settled' : 'none'
  if (relevant.some((s) => s.status === 'unpaid')) return 'unpaid'
  if (relevant.some((s) => s.status === 'pending')) return 'pending'
  return 'settled'
}

/** Equal split in cents; leftover pennies go to the first members listed. */
export function splitEqually(totalCents, memberIds) {
  const base = Math.floor(totalCents / memberIds.length)
  const extra = totalCents - base * memberIds.length
  return memberIds.map((member_id, i) => ({ member_id, amount_cents: base + (i < extra ? 1 : 0) }))
}

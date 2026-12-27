import { useState } from 'react'
import { createSplit, getBudgets, getGroups } from '../../services/api.js'
import { splitEqually } from '../../services/calculations.js'
import { useApi, useApp } from '../../context/AppContext.jsx'
import { Button, Field, FormError, Loading, Modal, inputClass, useSubmit } from '../ui.jsx'
import { currencySymbol, formatMoney, toCents, toMonthKey } from '../../utils/format.js'
import { ME } from '../../data/mockData.js'

export default function SplitModal({ onClose }) {
  const { done, groupId, setGroupId } = useApp()
  const groups = useApi(getGroups).data
  const budgets = useApi(() => getBudgets(toMonthKey(new Date()))).data
  const [form, setForm] = useState({ title: '', total: '', paid_by: ME, category_id: '', mode: 'equal' })
  const [chosen, setChosen] = useState(groupId)
  const [excluded, setExcluded] = useState([])
  const [custom, setCustom] = useState({})
  const { busy, error, setError, run } = useSubmit()
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  if (!groups || !budgets) return <Modal title="New Split" onClose={onClose}><Loading /></Modal>

  if (!groups.length) {
    return (
      <Modal title="New Split" onClose={onClose}>
        <p className="mb-4 text-sm text-slate-600">Create a group first, using the add button on the Split tab.</p>
        <Button className="w-full" onClick={onClose}>OK</Button>
      </Modal>
    )
  }

  const group = groups.find((g) => g.id === chosen) ?? groups[0]
  const categoryId = form.category_id || budgets.categories[0].id
  const total = toCents(form.total)
  const included = group.members.filter((m) => !excluded.includes(m.id))
  const equalShares = total > 0 && included.length ? splitEqually(total, included.map((m) => m.id)) : []
  const assigned = group.members.reduce((sum, m) => sum + (toCents(custom[m.id] || '0') || 0), 0)

  const changeGroup = (e) => {
    setChosen(e.target.value)
    setExcluded([])
    setCustom({})
    setForm({ ...form, paid_by: ME })
  }

  const submit = (e) => {
    e.preventDefault()
    if (!form.title.trim()) return setError('Give this split a title.')
    if (!(total > 0)) return setError('Enter a total greater than zero.')
    let shares = equalShares
    if (form.mode === 'custom') {
      shares = group.members.map((m) => ({ member_id: m.id, amount_cents: toCents(custom[m.id] || '0') }))
      if (shares.some((s) => Number.isNaN(s.amount_cents))) return setError('Check the custom amounts.')
      shares = shares.filter((s) => s.amount_cents > 0)
      if (assigned !== total) return setError(`Custom amounts must add up to ${formatMoney(total)}.`)
    }
    if (!shares.some((s) => s.member_id !== form.paid_by)) return setError('Include at least one person besides the payer.')
    run(async () => {
      await createSplit(group.id, { title: form.title.trim(), total_cents: total, paid_by: form.paid_by, category_id: categoryId, shares })
      setGroupId(group.id)
      done('Split added')
    })
  }

  return (
    <Modal title="New Split" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3">
        <Field label="Group">
          <select className={inputClass} value={group.id} onChange={changeGroup}>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
        <Field label="Title"><input className={inputClass} maxLength={60} placeholder="e.g. Pizza night" value={form.title} onChange={set('title')} /></Field>
        <Field label={`Total amount (${currencySymbol})`}><input className={inputClass} inputMode="decimal" placeholder="0.00" value={form.total} onChange={set('total')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Who paid?">
            <select className={inputClass} value={form.paid_by} onChange={set('paid_by')}>
              {group.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Your category">
            <select className={inputClass} value={categoryId} onChange={set('category_id')}>
              {budgets.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {[['equal', 'Split equally'], ['custom', 'Custom']].map(([mode, label]) => (
            <button key={mode} type="button" aria-pressed={form.mode === mode} onClick={() => setForm({ ...form, mode })} className={`rounded-lg py-2 ${form.mode === mode ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}>{label}</button>
          ))}
        </div>

        <ul className="space-y-2">
          {group.members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
              {form.mode === 'equal' ? (
                <>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4 accent-teal-600" checked={!excluded.includes(m.id)} onChange={() => setExcluded(excluded.includes(m.id) ? excluded.filter((id) => id !== m.id) : [...excluded, m.id])} />
                    {m.name}
                  </label>
                  <span className="font-semibold">{formatMoney(equalShares.find((s) => s.member_id === m.id)?.amount_cents ?? 0)}</span>
                </>
              ) : (
                <>
                  <span>{m.name}</span>
                  <input aria-label={`${m.name}'s share`} className={`${inputClass} !w-28 text-right`} inputMode="decimal" placeholder="0.00" value={custom[m.id] ?? ''} onChange={(e) => setCustom({ ...custom, [m.id]: e.target.value })} />
                </>
              )}
            </li>
          ))}
        </ul>
        {form.mode === 'custom' && total > 0 && (
          <p className={`text-sm font-medium ${assigned === total ? 'text-emerald-600' : 'text-amber-700'}`}>
            {assigned === total ? 'Amounts match the total.' : `${formatMoney(Math.abs(total - assigned))} ${assigned < total ? 'left to assign' : 'over the total'}`}
          </p>
        )}
        <FormError message={error} />
        <Button type="submit" className="w-full" disabled={busy}>Add Split</Button>
      </form>
    </Modal>
  )
}

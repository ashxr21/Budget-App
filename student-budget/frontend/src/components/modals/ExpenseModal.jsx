import { useState } from 'react'
import { getBudgets, logExpense } from '../../services/api.js'
import { useApi, useApp } from '../../context/AppContext.jsx'
import { Button, Field, FormError, Loading, Modal, inputClass, useSubmit } from '../ui.jsx'
import { currencySymbol, formatMoney, toCents, toDateKey, toMonthKey } from '../../utils/format.js'

export default function ExpenseModal({ defaultDate, onClose }) {
  const { done } = useApp()
  const today = toDateKey(new Date())
  const { data } = useApi(() => getBudgets(toMonthKey(new Date())))
  const [form, setForm] = useState({ title: '', amount: '', category_id: '', date: defaultDate ?? today })
  const { busy, error, setError, run } = useSubmit()
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const categoryId = form.category_id || data?.categories[0]?.id

  const submit = (e) => {
    e.preventDefault()
    const amount_cents = toCents(form.amount)
    if (!(amount_cents > 0)) return setError('Enter an amount greater than zero, with at most 2 decimals.')
    if (!form.title.trim()) return setError('Add a short description.')
    if (!form.date || form.date > today) return setError('Pick a date that is not in the future.')
    run(async () => {
      await logExpense({ title: form.title.trim(), amount_cents, category_id: categoryId, date: form.date })
      done(`Added ${formatMoney(amount_cents)} expense`)
    })
  }

  return (
    <Modal title="Add Expense" onClose={onClose}>
      {!data ? <Loading /> : (
        <form onSubmit={submit} noValidate className="space-y-3">
          <Field label={`Amount (${currencySymbol})`}>
            <input className={`${inputClass} text-2xl font-bold`} inputMode="decimal" placeholder="0.00" value={form.amount} onChange={set('amount')} />
          </Field>
          <Field label="What was it for?">
            <input className={inputClass} placeholder="e.g. Lunch" maxLength={60} value={form.title} onChange={set('title')} />
          </Field>
          <Field label="Category">
            <select className={inputClass} value={categoryId} onChange={set('category_id')}>
              {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Date">
            <input type="date" className={inputClass} max={today} value={form.date} onChange={set('date')} />
          </Field>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={busy}>Save Expense</Button>
        </form>
      )}
    </Modal>
  )
}

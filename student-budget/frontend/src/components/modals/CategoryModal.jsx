import { useState } from 'react'
import { createCategory } from '../../services/api.js'
import { useApp } from '../../context/AppContext.jsx'
import { Button, Field, FormError, Modal, inputClass, useSubmit } from '../ui.jsx'
import { COLORS, ICONS } from '../categoryStyles.js'
import { currencySymbol, toCents } from '../../utils/format.js'

export default function CategoryModal({ onClose }) {
  const { done } = useApp()
  const [form, setForm] = useState({ name: '', limit: '', examples: '', icon: 'misc', color: 'slate' })
  const { busy, error, setError, run } = useSubmit()
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const submit = (e) => {
    e.preventDefault()
    const limit_cents = toCents(form.limit)
    if (!form.name.trim()) return setError('Name your category.')
    if (!(limit_cents > 0)) return setError('Set a monthly limit greater than zero.')
    run(async () => {
      await createCategory({ name: form.name.trim(), examples: form.examples.trim(), icon: form.icon, color: form.color, limit_cents })
      done('Category created')
    })
  }

  return (
    <Modal title="New Budget Category" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3">
        <Field label="Name"><input className={inputClass} maxLength={30} placeholder="e.g. Health" value={form.name} onChange={set('name')} /></Field>
        <Field label={`Monthly limit (${currencySymbol})`}><input className={inputClass} inputMode="decimal" placeholder="50.00" value={form.limit} onChange={set('limit')} /></Field>
        <Field label="Examples (optional)"><input className={inputClass} maxLength={50} placeholder="Pharmacy, gym" value={form.examples} onChange={set('examples')} /></Field>
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-600">Icon</legend>
          <div className="flex gap-2">
            {Object.entries(ICONS).map(([key, Icon]) => (
              <button key={key} type="button" aria-label={`${key} icon`} aria-pressed={form.icon === key} onClick={() => setForm({ ...form, icon: key })} className={`rounded-xl border p-2.5 ${form.icon === key ? 'border-teal-600 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-500'}`}>
                <Icon size={20} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-600">Color</legend>
          <div className="flex gap-3">
            {Object.entries(COLORS).map(([key, c]) => (
              <button key={key} type="button" aria-label={`${key} color`} aria-pressed={form.color === key} onClick={() => setForm({ ...form, color: key })} className={`h-8 w-8 rounded-full ${c.dot} ${form.color === key ? 'ring-2 ring-slate-900 ring-offset-2' : ''}`} />
            ))}
          </div>
        </fieldset>
        <FormError message={error} />
        <Button type="submit" className="w-full" disabled={busy}>Create Category</Button>
      </form>
    </Modal>
  )
}

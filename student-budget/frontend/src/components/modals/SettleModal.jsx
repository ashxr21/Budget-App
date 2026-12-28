import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { getGroupSplits, settleSplit } from '../../services/api.js'
import { useApi, useApp } from '../../context/AppContext.jsx'
import { Button, Field, FormError, Loading, Modal, inputClass, useSubmit } from '../ui.jsx'
import { formatMoney } from '../../utils/format.js'

// Placeholder links only. Confirm each provider's current link format before going live;
// GCash in particular may not offer a public person-to-person payment link.
const METHODS = {
  venmo: { label: 'Venmo', link: (name, amt) => `venmo://paycharge?txn=pay&recipients=${encodeURIComponent(name)}&amount=${amt}` },
  cashapp: { label: 'Cash App', link: (name, amt) => `https://cash.app/$${encodeURIComponent(name)}/${amt}` },
  gcash: { label: 'GCash', link: (name, amt) => `gcash://send?to=${encodeURIComponent(name)}&amount=${amt}` },
}

export default function SettleModal({ onClose }) {
  const { done, groupId } = useApp()
  const { data } = useApi(() => getGroupSplits(groupId), groupId)
  const [memberId, setMemberId] = useState('')
  const [method, setMethod] = useState('venmo')
  const [preview, setPreview] = useState('')
  const { busy, error, run } = useSubmit()

  if (!data) return <Modal title="Record Settle-Up" onClose={onClose}><Loading /></Modal>

  if (!data.group) {
    return (
      <Modal title="Record Settle-Up" onClose={onClose}>
        <p className="mb-4 text-sm text-slate-600">Create a group first.</p>
        <Button className="w-full" onClick={onClose}>OK</Button>
      </Modal>
    )
  }

  const open = data.balances.filter((b) => b.net_cents !== 0)
  const person = open.find((b) => b.member_id === memberId) ?? open[0]
  if (!person) {
    return (
      <Modal title="Record Settle-Up" onClose={onClose}>
        <p className="mb-4 text-sm text-slate-600">Nothing to settle in {data.group.name} right now.</p>
        <Button className="w-full" onClick={onClose}>Done</Button>
      </Modal>
    )
  }

  const youPay = person.net_cents < 0
  const amount = Math.abs(person.net_cents)

  return (
    <Modal title="Record Settle-Up" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => {
            await settleSplit(data.group.id, { member_id: person.member_id, method })
            done(youPay ? 'Marked as pending confirmation' : 'Marked as settled')
          })
        }}
      >
        <Field label="With">
          <select className={inputClass} value={person.member_id} onChange={(e) => { setMemberId(e.target.value); setPreview('') }}>
            {open.map((b) => (
              <option key={b.member_id} value={b.member_id}>
                {b.net_cents < 0 ? `You owe ${b.name}` : `${b.name} owes you`} {formatMoney(Math.abs(b.net_cents))}
              </option>
            ))}
          </select>
        </Field>
        <p className="py-2 text-center text-3xl font-bold">{formatMoney(amount)}</p>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(METHODS).map(([key, m]) => (
            <button key={key} type="button" aria-pressed={method === key} onClick={() => { setMethod(key); setPreview('') }} className={`rounded-xl border py-2.5 text-sm font-semibold ${method === key ? 'border-teal-600 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600'}`}>{m.label}</button>
          ))}
        </div>
        {youPay && (
          <Button variant="secondary" className="w-full" onClick={() => setPreview(METHODS[method].link(person.name, (amount / 100).toFixed(2)))}>
            <ExternalLink size={16} /> Open {METHODS[method].label}
          </Button>
        )}
        {preview && <p className="break-all rounded-xl bg-slate-100 p-3 text-xs text-slate-600">Demo only, no app was opened. Link: {preview}</p>}
        <FormError message={error} />
        <Button type="submit" className="w-full" disabled={busy}>{youPay ? 'I sent this payment' : 'I received this payment'}</Button>
      </form>
    </Modal>
  )
}

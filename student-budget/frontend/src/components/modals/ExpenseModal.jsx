import { useState } from 'react'
import { createGroup } from '../../services/api.js'
import { useApp } from '../../context/AppContext.jsx'
import { Button, Field, FormError, Modal, inputClass, useSubmit } from '../ui.jsx'

export default function GroupModal({ onClose }) {
  const { done, setGroupId } = useApp()
  const [name, setName] = useState('')
  const [members, setMembers] = useState('')
  const { busy, error, setError, run } = useSubmit()

  const submit = (e) => {
    e.preventDefault()
    const member_names = members.split(',').map((m) => m.trim()).filter(Boolean)
    if (!name.trim()) return setError('Name your group.')
    if (!member_names.length) return setError('Add at least one other person.')
    if (new Set(member_names.map((m) => m.toLowerCase())).size !== member_names.length) return setError('Give each person a different name.')
    run(async () => {
      const group = await createGroup({ name: name.trim(), member_names })
      setGroupId(group.id)
      done('Group created')
    })
  }

  return (
    <Modal title="New Group" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3">
        <Field label="Group name"><input className={inputClass} maxLength={40} placeholder="e.g. Study Buddies" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Other members, separated by commas"><input className={inputClass} placeholder="Kim, Noah" value={members} onChange={(e) => setMembers(e.target.value)} /></Field>
        <FormError message={error} />
        <Button type="submit" className="w-full" disabled={busy}>Create Group</Button>
      </form>
    </Modal>
  )
}

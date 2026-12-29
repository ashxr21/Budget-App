import { useState } from 'react'
import { Wallet } from 'lucide-react'
import { signIn, signUp, useThisDeviceOnly as continueOnDevice } from '../services/api.js'
import { Button, Card, Field, FormError, inputClass, useSubmit } from '../components/ui.jsx'

export default function Auth({ onSignedIn }) {
    const [mode, setMode] = useState('in')
    const [form, setForm] = useState({ name: '', email: '', password: '' })
    const { busy, error, setError, run } = useSubmit()
    const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
    const isUp = mode === 'up'

const submit = (e) => {
    e.preventDefault()
    if (isUp && !form.name.trim()) return setError('Enter your name.')
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError('Enter a valid email address.')
    if (form.password.length < 8) return setError('Password must be at least 8 characters.')
    run(async () => onSignedIn(await (isUp ? signUp : signIn)({ ...form, name: form.name.trim() })))
}

return (
    <main className="flex min-h-dvh flex-col justify-center px-5 py-10">
        <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-white"><Wallet size={28} /></div>
        <h1 className="text-2xl font-bold">Pocket Budget</h1>
        <p className="text-sm text-slate-500">Track your money. Split bills fairly.</p>
        </div>
    <Card className="space-y-4 p-5">
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {[['in', 'Sign In'], ['up', 'Sign Up']].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setMode(id); setError('') }} className={`rounded-lg py-2 ${mode === id ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}>{label}</button>
        ))}
        </div>
        <form onSubmit={submit} noValidate className="space-y-3">
            {isUp && <Field label="Name"><input className={inputClass} autoComplete="name" value={form.name} onChange={set('name')} /></Field>}
            <Field label="Email"><input type="email" className={inputClass} autoComplete="email" placeholder="you@gmail.com" value={form.email} onChange={set('email')} /></Field>
            <Field label="Password"><input type="password" className={inputClass} autoComplete={isUp ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} /></Field>
            <FormError message={error} />
            <Button type="submit" className="w-full" disabled={busy}>{isUp ? 'Create Account' : 'Sign In'}</Button>
        </form>
        <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" /></div>
        <Button variant="secondary" className="w-full" disabled={busy} onClick={() => setError('Google sign-in isn’t set up yet. It needs your Supabase and Google keys.')}>
            <span aria-hidden="true" className="text-base font-bold text-blue-600">G</span> Continue with Google
        </Button>
        </Card>
        <button type="button" disabled={busy} onClick={() => run(async () => onSignedIn(await continueOnDevice()))} className="mt-4 text-center text-sm font-semibold text-teal-700">
        Try it without an account (stays on this device)
        </button>
        </main>
    )
}

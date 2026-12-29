import { AlertCircle, ChartPie, ChevronRight, Plus, Settings, Split, Users } from 'lucide-react'
import { getDashboard, getProfile } from '../services/api.js'
import { useApi, useApp } from '../context/AppContext.jsx'
import { Avatar, Card, Loading, ProgressBar } from '../components/ui.jsx'
import { COLORS, ICONS } from '../components/categoryStyles.js'
import { dateLabel, formatMoney, monthLabel } from '../utils/format.js'

export default function Home() {
  const { setTab, openModal, setGroupId } = useApp()
  const { data } = useApi(getDashboard)
  const profile = useApi(getProfile).data
  if (!data || !profile) return <Loading />

  const { summary, activity, owed_groups } = data
  const over = summary.remaining_cents < 0
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const actions = [
    ['Add Expense', Plus, () => openModal('expense')],
    ['Split Bill', Split, () => openModal('split')],
    ['View Budgets', ChartPie, () => setTab('budgets')],
    ['Settings', Settings, () => setTab('settings')],
  ]

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">{greeting},</p>
          <h1 className="text-xl font-bold">{profile.user.name.split(' ')[0]}</h1>
        </div>
        <button type="button" onClick={() => setTab('settings')} aria-label="Open profile"><Avatar name={profile.user.name} /></button>
      </header>

      <section className="rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-700 p-5 text-white shadow-lg shadow-teal-900/10">
        <p className="text-sm text-teal-50">Safe-to-Spend · {monthLabel(summary.month)}</p>
        <p data-testid="safe-to-spend" className="mt-1 text-4xl font-bold tracking-tight">{formatMoney(summary.remaining_cents)}</p>
        <p className="mb-3 text-sm text-teal-50">
          {over ? 'over your' : 'left of'} {formatMoney(summary.limit_cents)} limit
          {summary.rollover_cents > 0 && ` (includes ${formatMoney(summary.rollover_cents)} carried over)`}
        </p>
        <ProgressBar label="Monthly spending" value={summary.spent_cents} max={summary.limit_cents} barClass={over ? 'bg-rose-300' : 'bg-white'} trackClass="bg-white/25" />
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-white/15 p-3">
            <p className="text-teal-50">Days left</p>
            <p className="text-lg font-bold">{summary.days_remaining}</p>
          </div>
          <div className="rounded-xl bg-white/15 p-3">
            <p className="text-teal-50">Daily allowance</p>
            <p className="text-lg font-bold">{formatMoney(summary.daily_allowance_cents)}</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-4 gap-2">
        {actions.map(([label, Icon, onClick]) => (
          <button key={label} type="button" onClick={onClick} className="flex flex-col items-center gap-2 text-center text-xs font-semibold text-slate-600">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200/70 bg-white text-teal-600 shadow-sm"><Icon size={22} /></span>
            {label}
          </button>
        ))}
      </div>

      {owed_groups.map((g) => (
        <button key={g.group_id} type="button" onClick={() => { setGroupId(g.group_id); setTab('split') }} className="flex w-full items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-left text-sm font-medium text-amber-900">
          <AlertCircle size={20} className="shrink-0" />
          <span className="flex-1">You owe {formatMoney(-g.net_cents)} in {g.name}</span>
          <ChevronRight size={18} />
        </button>
      ))}

      <section>
        <h2 className="mb-2 font-bold">Recent Activity</h2>
        <Card className="divide-y divide-slate-100 !py-1">
          {activity.length === 0 && <p className="py-4 text-sm text-slate-500">No activity yet.</p>}
          {activity.map((item) => {
            const category = summary.categories.find((c) => c.id === item.category_id)
            const Icon = item.kind === 'split' ? Users : ICONS[category.icon]
            return (
              <div key={item.id} className="flex items-center gap-3 py-3">
                <span className={`rounded-xl p-2.5 ${COLORS[category.color].chip}`}><Icon size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{item.title}</p>
                  <p className="truncate text-xs text-slate-500">{dateLabel(item.date)} · {item.kind === 'split' ? `Your share · ${item.group_name}` : category.name}</p>
                </div>
                <p className="text-sm font-bold">-{formatMoney(item.amount_cents)}</p>
              </div>
            )
          })}
        </Card>
      </section>
    </div>
  )
}

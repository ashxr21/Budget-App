import { ChartPie, House, Settings, Users } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'

const tabs = [
  ['home', 'Home', House],
  ['budgets', 'Budgets', ChartPie],
  ['split', 'Split', Users],
  ['settings', 'Settings', Settings],
]

export default function BottomNav() {
  const { tab, setTab } = useApp()
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className="grid grid-cols-4">
        {tabs.map(([id, label, Icon]) => (
          <li key={id}>
            <button type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className={`flex w-full flex-col items-center gap-1 py-2.5 text-xs font-semibold ${tab === id ? 'text-teal-600' : 'text-slate-400'}`}>
              <Icon size={22} />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

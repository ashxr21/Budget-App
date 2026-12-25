import { useEffect, useState } from 'react'
import SyncBar from './components/SyncBar.jsx'
import { store } from './services/store.js'
import { syncNow } from './services/sync.js'
import { AppContext } from './context/AppContext.jsx'
import { restoreSession, signOut } from './services/api.js'
import BottomNav from './components/BottomNav.jsx'
import ExpenseModal from './components/modals/ExpenseModal.jsx'
import SplitModal from './components/modals/SplitModal.jsx'
import SettleModal from './components/modals/SettleModal.jsx'
import CategoryModal from './components/modals/CategoryModal.jsx'
import GroupModal from './components/modals/GroupModal.jsx'
import Auth from './pages/Auth.jsx'
import Home from './pages/Home.jsx'
import Budgets from './pages/Budgets.jsx'
import SplitPage from './pages/Split.jsx'
import SettingsPage from './pages/Settings.jsx'

const PAGES = { home: Home, budgets: Budgets, split: SplitPage, settings: SettingsPage }
const MODALS = { expense: ExpenseModal, split: SplitModal, settle: SettleModal, category: CategoryModal, group: GroupModal }

export default function App() {
    const [user, setUser] = useState(restoreSession)
    const [tab, setTab] = useState('home')
    const [groupId, setGroupId] = useState('g_apt') // With a real backend, default to the first group returned.
    const [modal, setModal] = useState(null)
    const [version, setVersion] = useState(0)
    const [toast, setToast] = useState('')

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2500)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

const refresh = () => setVersion((v) => v + 1)

  // Sync on start, after each change, when the connection returns and when the app is reopened.
  useEffect(() => {
    if (!user) return
    const unsubscribe = store.subscribe((reason) => (reason === 'local' ? syncNow() : refresh()))
    const wake = () => syncNow()
    window.addEventListener('online', wake)
    document.addEventListener('visibilitychange', wake)
    syncNow()
    return () => {
        unsubscribe()
        window.removeEventListener('online', wake)
        document.removeEventListener('visibilitychange', wake)
    }
  }, [user])
  const context = {
    tab, setTab, groupId, setGroupId, version, refresh,
    openModal: (name, props = {}) => setModal({ name, props }),
    /** Call after any successful change: closes the modal, reloads data, shows a message. */
    done: (message) => {
        setModal(null)
        refresh()
        setToast(message)
    },
    onSignOut: async () => {
        await signOut()
        setUser(null)
        setTab('home')
        setModal(null)
        setToast('')
    },
  }

  const Page = PAGES[tab]
  const ActiveModal = modal && MODALS[modal.name]

  return (
    <AppContext.Provider value={context}>
      <div className="relative mx-auto min-h-dvh max-w-md bg-slate-50 sm:shadow-2xl">
        {!user ? (
          <Auth onSignedIn={setUser} />
        ) : (
          <>
            <main className="px-4 pt-5 pb-28">
              <SyncBar />
              <Page />
                </main>
            <BottomNav />
            {ActiveModal && <ActiveModal {...modal.props} onClose={() => setModal(null)} />}
        </>
        )}
            <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4">
                {toast && <p className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg">{toast}</p>}
            </div>
        </div>
        </AppContext.Provider>
    )
}

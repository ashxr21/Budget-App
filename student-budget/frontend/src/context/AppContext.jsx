import { createContext, useContext, useEffect, useState } from 'react'

export const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

/**
 * Loads data from an api.js function and reloads it whenever `refresh()` is called.
 * `key` identifies what is being loaded (month, group id) so stale results are never shown.
 */
export function useApi(load, key = '') {
    const { version } = useApp()
    const [state, setState] = useState({ key: null, data: null, error: null })

useEffect(() => {
    let active = true
    load()
        .then((data) => active && setState({ key, data, error: null }))
        .catch((error) => active && setState({ key, data: null, error: error.message }))
    return () => {
        active = false
    }
  }, [version, key]) // eslint-disable-line react-hooks/exhaustive-deps

    return state.key === key ? state : { data: null, error: null }
}

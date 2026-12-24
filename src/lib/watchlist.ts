import { useSyncExternalStore } from 'react'

// Same storage key as the first version of CoinX, so nobody loses their saved coins.
const KEY = 'savedList'
const listeners = new Set<() => void>()

function read(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []
  } catch { return [] }
}

let saved = read()
const publish = (next: string[]) => { saved = next; listeners.forEach((notify) => notify()) }
window.addEventListener('storage', (event) => { if (event.key === KEY) publish(read()) })

export function toggleSaved(id: string) {
  const list = read()
  const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* blocked storage */ }
  publish(next)
}

const subscribe = (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify) } }
export const useSaved = () => useSyncExternalStore(subscribe, () => saved)

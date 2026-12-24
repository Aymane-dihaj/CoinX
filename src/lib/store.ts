import { useSyncExternalStore } from 'react'

/** Cached prices share this browser's storage with saved coins and buys. */
export const CACHE = 'cx:'

/** Writes to storage. When it is full, cached prices make room, because they can be loaded again. */
export function write(key: string, value: unknown) {
  const text = JSON.stringify(value)
  try { localStorage.setItem(key, text); return } catch { /* full or blocked */ }
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(CACHE)).forEach((k) => localStorage.removeItem(k))
    localStorage.setItem(key, text)
  } catch { /* blocked: the page still works until the tab closes */ }
}

/** A list kept in this browser and shared by every component and tab that shows it. */
export function createList<T>(key: string, isValid: (item: unknown) => item is T) {
  const listeners = new Set<() => void>()
  const read = (): T[] => {
    try {
      const list: unknown = JSON.parse(localStorage.getItem(key) || '[]')
      return Array.isArray(list) ? list.filter(isValid) : []
    } catch { return [] }
  }
  let current = read()
  const publish = (next: T[]) => { current = next; listeners.forEach((notify) => notify()) }
  window.addEventListener('storage', (event) => { if (event.key === key) publish(read()) })
  const subscribe = (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify) } }

  return {
    use: () => useSyncExternalStore(subscribe, () => current),
    update(change: (list: T[]) => T[]) {
      const next = change(read())
      write(key, next)
      publish(next)
    },
  }
}

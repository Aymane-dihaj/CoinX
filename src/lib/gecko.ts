// One door to CoinGecko. Every page goes through here so answers are shared,
// and a rate limit (429) falls back to the last good answer instead of a blank page.
import { CACHE, write } from './store'

const BASE ='https://api.coingecko.com/api/v3'
const KEY = import.meta.env.VITE_API_KEY as string | undefined
const FRESH_MS = 55_000

export interface Stamped<T> { data: T; at: number }

const memory = new Map<string, Stamped<unknown>>()
const pending = new Map<string, Promise<Stamped<unknown>>>()

/** The last answer for a path, however old, without asking the network. */
export function lastKnown<T>(path: string): Stamped<T> | null {
  const hit = memory.get(path)
  if (hit) return hit as Stamped<T>
  try {
    const raw = localStorage.getItem(CACHE + path)
    if (raw) return JSON.parse(raw) as Stamped<T>
  } catch { /* storage can be blocked */ }
  return null
}

function keep(path: string, value: Stamped<unknown>) {
  memory.set(path, value)
  write(CACHE + path, value)
}

async function ask<T>(path: string): Promise<Stamped<T>> {
  const url = new URL(BASE + path)
  if (KEY) url.searchParams.set('x_cg_demo_api_key', KEY)
  // When CoinGecko limits requests it also blocks the browser from reading why, so the fetch itself fails.
  const response = await fetch(url).catch(() => { throw new Error(navigator.onLine ? 'CoinGecko is limiting requests' : 'You are offline') })
  if (!response.ok) {
    throw new Error(response.status === 429 ? 'CoinGecko is limiting requests' : `CoinGecko answered ${response.status}`)
  }
  const value = { data: (await response.json()) as T, at: Date.now() }
  keep(path, value)
  return value
}

export function gecko<T>(path: string, freshMs = FRESH_MS): Promise<Stamped<T>> {
  const hit = lastKnown<T>(path)
  if (hit && Date.now() - hit.at < freshMs) return Promise.resolve(hit)
  let request = pending.get(path) as Promise<Stamped<T>> | undefined
  if (!request) {
    request = ask<T>(path)
      .catch((error) => { if (hit) return hit; throw error })
      .finally(() => { pending.delete(path) })
    pending.set(path, request)
  }
  return request
}

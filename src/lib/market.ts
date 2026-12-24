import { useCallback, useEffect, useMemo, useState } from 'react'
import { gecko, lastKnown, type Stamped } from './gecko'

export type Span = '1h' | '24h' | '7d'

export interface MarketCoin {
  id: string
  symbol: string
  name: string
  image: string
  current_price: number
  market_cap: number
  market_cap_rank: number
  total_volume: number
  high_24h: number | null
  low_24h: number | null
  ath: number
  ath_change_percentage: number
  price_change_percentage_1h_in_currency: number | null
  price_change_percentage_24h_in_currency: number | null
  price_change_percentage_7d_in_currency: number | null
  sparkline_in_7d?: { price: number[] }
}

export const MARKETS = '/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=1h,24h,7d'

export const changeOf = (coin: MarketCoin, span: Span) => coin[`price_change_percentage_${span}_in_currency`] ?? 0
export const weekOf = (coin: MarketCoin) => coin.sparkline_in_7d?.price ?? []

/** Dollar, euro and fund tokens: the price barely moved all week. Measured, not a hand-kept list. */
export function isPegged(coin: MarketCoin) {
  const week = weekOf(coin)
  if (week.length < 24) return false
  const low = Math.min(...week)
  return (Math.max(...week) - low) / low < 0.02
}

interface State<T> { path: string | null; value: Stamped<T> | null; error: string | null }

/** Shows the last known answer at once, then refreshes while the tab is visible. */
export function useGecko<T>(path: string | null, everyMs = 0) {
  const [state, setState] = useState<State<T>>(() => ({ path, value: path ? lastKnown<T>(path) : null, error: null }))

  const reload = useCallback(() => {
    if (!path) return
    gecko<T>(path)
      .then((value) => setState({ path, value, error: null }))
      .catch((error: Error) => setState((s) => ({ path, value: s.path === path ? s.value : null, error: error.message })))
  }, [path])

  useEffect(() => {
    reload()
    if (!everyMs) return
    const tick = () => { if (!document.hidden) reload() }
    const id = setInterval(tick, everyMs)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [reload, everyMs])

  const current = state.path === path ? state : { value: path ? lastKnown<T>(path) : null, error: null }
  return { data: current.value?.data ?? null, at: current.value?.at ?? 0, error: current.error, reload }
}

export function useMarket() {
  const loaded = useGecko<MarketCoin[]>(MARKETS, 60_000)
  const coins = useMemo(() => (loaded.data ?? []).filter((c) => c.current_price != null), [loaded.data])
  return { ...loaded, coins }
}

/** Live rows for certain coins, including ones outside the top 100. */
export function useCoins(ids: string[]) {
  const market = useMarket()
  const missing = market.coins.length ? [...new Set(ids)].filter((id) => !market.coins.some((c) => c.id === id)).sort() : []
  const extra = useGecko<MarketCoin[]>(missing.length
    ? `/coins/markets?vs_currency=usd&ids=${missing.map(encodeURIComponent).join()}&sparkline=true&price_change_percentage=1h,24h,7d`
    : null, 60_000)
  const byId = useMemo(
    () => new Map([...market.coins, ...(extra.data ?? [])].filter((c) => c.current_price != null).map((c) => [c.id, c])),
    [market.coins, extra.data],
  )
  // CoinGecko answered, and it has no price for these.
  const unknown = extra.data ? missing.filter((id) => !byId.has(id)) : []
  return { ...market, error: market.error ?? extra.error, byId, unknown }
}

/** Added up from the coins on screen. CoinGecko's own total can lag and contradict them. */
export function totalOf(coins: MarketCoin[]) {
  if (!coins.length) return null
  let now = 0
  let before = 0
  for (const c of coins) { now += c.market_cap; before += c.market_cap / (1 + changeOf(c, '24h') / 100) }
  return { value: now, change: (now / before - 1) * 100 }
}

export interface Mood { value: number; label: string }
/** Fear and Greed Index from alternative.me. */
export function useMood() {
  const [mood, setMood] = useState<Mood | null>(null)
  useEffect(() => {
    let on = true
    fetch('https://api.alternative.me/fng/?limit=1')
      .then((r) => r.json())
      .then((j) => { if (on && j?.data?.[0]) setMood({ value: Number(j.data[0].value), label: j.data[0].value_classification }) })
      .catch(() => { /* the page works without it */ })
    return () => { on = false }
  }, [])
  return mood
}

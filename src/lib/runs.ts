import { useEffect, useMemo, useState } from 'react'
import { gecko } from './gecko'
import { weekOf, type MarketCoin } from './market'

export const STEPS = 168
export const LAST = STEPS - 1
/** Lines are told apart by pattern, not colour. */
export const DASHES = [[], [12, 7], [3, 6], [18, 6, 3, 6]]

/** One line on a track: where the coin stands against its own starting price, moment by moment. */
export interface Runner {
  id: string
  name: string
  symbol: string
  image: string
  run: number[]
  values: number[]
}

type Named = Pick<Runner, 'id' | 'name' | 'symbol' | 'image'>
const toRun = (values: number[]) => values.map((v) => (v / values[0] - 1) * 100)

/** The last week, hour by hour. It arrives with the market list, so it costs no request. */
export function weekRunner(coin: MarketCoin): Runner | null {
  const values = weekOf(coin).slice(-STEPS)
  if (values.length < STEPS || !values[0]) return null
  // The hourly line can be up to an hour old, so it ends on the live price.
  values[LAST] = coin.current_price
  return { id: coin.id, name: coin.name, symbol: coin.symbol, image: coin.image, values, run: toRun(values) }
}

/** Puts any series on the same evenly spaced moments, so different coins line up. */
function resample(points: [number, number][], from: number, to: number) {
  const out: number[] = []
  let i = 0
  for (let s = 0; s < STEPS; s++) {
    const t = from + ((to - from) * s) / LAST
    while (i < points.length - 2 && points[i + 1][0] < t) i++
    const [t0, v0] = points[i]
    const [t1, v1] = points[Math.min(i + 1, points.length - 1)]
    const share = t1 === t0 ? 0 : Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
    out.push(v0 + (v1 - v0) * share)
  }
  return out
}

export type Measure = 'prices' | 'market_caps' | 'total_volumes'
type History = Record<Measure, [number, number][]>
interface Result { key: string; runners: Runner[]; from: number; to: number; error: string | null }
const EMPTY: Runner[] = []

/** History of some coins over a number of days, all lined up from the same start. */
export function useHistory(coins: Named[], days: number, measure: Measure = 'prices') {
  const key = `${coins.map((c) => c.id).join()}|${days}|${measure}`
  const [result, setResult] = useState<Result | null>(null)
  const [attempt, setAttempt] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = useMemo(() => coins, [key])
  useEffect(() => {
    if (!list.length) return
    let on = true
    let again: ReturnType<typeof setTimeout> | undefined
    Promise.all(list.map((c) => gecko<History>(`/coins/${encodeURIComponent(c.id)}/market_chart?vs_currency=usd&days=${days}`, days > 7 ? 60 * 60_000 : 5 * 60_000)))
      .then((answers) => {
        if (!on) return
        const series = answers.map((a) => a.data[measure].filter((p) => p[1] > 0))
        if (series.some((s) => s.length < 2)) throw new Error('There is no history for this range')
        // A young coin shortens the race for everyone, otherwise the starts would not match.
        const from = Math.max(...series.map((s) => s[0][0]))
        const to = Math.min(...series.map((s) => s[s.length - 1][0]))
        setResult({
          key, from, to, error: null,
          runners: list.map((c, i) => { const values = resample(series[i], from, to); return { ...c, values, run: toRun(values) } }),
        })
      })
      .catch((error: Error) => {
        if (!on) return
        setResult({ key, from: 0, to: 0, runners: EMPTY, error: error.message })
        // Coins that did load are kept, so every new try asks for less.
        again = setTimeout(() => setAttempt((n) => n + 1), 15_000)
      })
    return () => { on = false; clearTimeout(again) }
  }, [key, list, days, measure, attempt])
  const ready = result?.key === key ? result : null
  return { runners: ready?.runners ?? EMPTY, from: ready?.from ?? 0, to: ready?.to ?? 0, error: ready?.error ?? null, retry: () => setAttempt((n) => n + 1) }
}

export const front = (runners: Runner[], step: number) =>
  runners.reduce<Runner | null>((best, r) => (!best || r.run[step] > best.run[step] ? r : best), null)

/** What happened on the way: who was in front for how long, and the worst fall of each coin. */
export function raceStory(runners: Runner[], step: number) {
  const ahead = new Map(runners.map((r) => [r.id, 0]))
  let changes = 0
  let before: string | null = null
  for (let s = 1; s <= step; s++) {
    const id = front(runners, s)?.id
    if (!id) break
    ahead.set(id, ahead.get(id)! + 1)
    if (before && before !== id) changes++
    before = id
  }
  const fall = new Map(runners.map((r) => {
    let top = r.values[0]
    let worst = 0
    for (let s = 0; s <= step; s++) { top = Math.max(top, r.values[s]); worst = Math.min(worst, r.values[s] / top - 1) }
    return [r.id, worst * 100]
  }))
  return { changes, fall, ahead: new Map([...ahead].map(([id, n]) => [id, step > 0 ? (n / step) * 100 : 0])) }
}

export const momentText =(from: number, to: number, step: number) => {
  const options: Intl.DateTimeFormatOptions = to - from > 40 * 86_400_000
    ? { day: 'numeric', month: 'short', year: 'numeric' }
    : { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
  return new Date(from + ((to - from) * step) / LAST).toLocaleString([], options)
}

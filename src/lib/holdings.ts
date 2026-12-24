import type { MarketCoin } from './market'
import { createList } from './store'

export interface Buy { key: string; coinId: string; name: string; symbol: string; image: string; amount: number; paid: number }

const isBuy = (item: unknown): item is Buy => {
  const b = item as Buy
  return !!b && typeof b.key === 'string' && typeof b.coinId === 'string' && b.amount > 0 && b.paid >= 0
}
const list = createList('coinx:buys', isBuy)

export const useBuys = list.use
export const addBuy = (buy: Omit<Buy, 'key'>) => list.update((all) => [...all, { ...buy, key: crypto.randomUUID() }])
export const removeBuy = (key: string) => list.update((all) => all.filter((b) => b.key !== key))

export interface Holding { coin: MarketCoin; amount: number; cost: number; value: number; gain: number; gainPercent: number | null }

export function holdingsOf(buys: Buy[], coins: Map<string, MarketCoin>) {
  const byCoin = new Map<string, Holding>()
  for (const buy of buys) {
    const coin = coins.get(buy.coinId)
    if (!coin) continue
    const h = byCoin.get(buy.coinId) ?? { coin, amount: 0, cost: 0, value: 0, gain: 0, gainPercent: null }
    h.amount += buy.amount
    h.cost += buy.amount * buy.paid
    h.value = h.amount * coin.current_price
    h.gain = h.value - h.cost
    h.gainPercent = h.cost > 0 ? (h.gain / h.cost) * 100 : null
    byCoin.set(buy.coinId, h)
  }
  const holdings = [...byCoin.values()].sort((a, b) => b.value - a.value)
  const cost = holdings.reduce((sum, h) => sum + h.cost, 0)
  const value = holdings.reduce((sum, h) => sum + h.value, 0)
  return { holdings, cost, value, gain: value - cost, gainPercent: cost > 0 ? ((value - cost) / cost) * 100 : null }
}

import { createList } from './store'

export interface PriceAlert {
  key: string
  coinId: string
  name: string
  symbol: string
  image: string
  way: 'up' | 'down'
  target: number
  hitAt?: number
  hitPrice?: number
}

const isAlert = (item: unknown): item is PriceAlert => {
  const a = item as PriceAlert
  return !!a && typeof a.key === 'string' && typeof a.coinId === 'string' && a.target > 0 && (a.way === 'up' || a.way === 'down')
}
const list = createList('coinx:alerts', isAlert)

export const useAlerts = list.use
export const addAlert = (alert: Omit<PriceAlert, 'key'>) => list.update((all) => [{ ...alert, key: crypto.randomUUID() }, ...all])
export const removeAlert = (key: string) => list.update((all) => all.filter((a) => a.key !== key))
export const markHit = (key: string, price: number) =>
  list.update((all) => all.map((a) => (a.key === key ? { ...a, hitAt: Date.now(), hitPrice: price } : a)))
export const isHit = (alert: PriceAlert, price: number) => (alert.way === 'up' ? price >= alert.target : price <= alert.target)

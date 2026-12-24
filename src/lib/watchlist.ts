import { createList } from './store'

// Same storage key as the first version of CoinX, so nobody loses their saved coins.
const list = createList('savedList', (item): item is string => typeof item === 'string')

export const useSaved = list.use
export const toggleSaved = (id: string) =>
  list.update((saved) => (saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id]))

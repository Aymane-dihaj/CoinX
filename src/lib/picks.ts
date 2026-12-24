import { createList } from './store'

export interface Result { at: number; won: boolean }

const list = createList('coinx:picks', (item): item is Result => {
  const r = item as Result
  return !!r && typeof r.at === 'number' && typeof r.won === 'boolean'
})

export const useResults = list.use
export const addResult = (won: boolean) => list.update((all) => [...all, { at: Date.now(), won }].slice(-1000))
export const clearResults = () => list.update(() => [])

export function scoreOf(results: Result[]) {
  let streak = 0
  let best = 0
  for (const r of results) { streak = r.won ? streak + 1 : 0; best = Math.max(best, streak) }
  const won = results.filter((r) => r.won).length
  return { played: results.length, won, streak, best }
}

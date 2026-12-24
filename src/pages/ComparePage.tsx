import { useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { openSearch } from '@/components/CoinSearch'
import { Page } from '@/components/Page'
import { ReplayBar } from '@/components/race/ReplayBar'
import { Track, type TrackHandle } from '@/components/race/Track'
import { Button, CoinLogo, Lead, Segmented } from '@/components/race/ui'
import { useReplay } from '@/components/race/useReplay'
import { money, percent, price } from '@/lib/format'
import { useCoins, type MarketCoin } from '@/lib/market'
import { LAST, momentText, useHistory } from '@/lib/runs'

const RANGES = [[1, 'Day'], [7, 'Week'], [30, 'Month'], [365, 'Year']] as const
const MOST = 4
const PATTERNS = ['', '12 7', '3 6', '18 6 3 6']

export default function ComparePage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [days, setDays] = useState<number>(7)
  const asked = params.get('coins')
  const ids = useMemo(() => {
    const list = [...new Set((asked ?? 'bitcoin,ethereum').split(',').filter((id) => /^[\w.-]+$/.test(id)))]
    return list.slice(0, MOST)
  }, [asked])
  const setIds = (next: string[]) => setParams({ coins: next.join(',') }, { replace: true })
  const { byId, error: marketError } = useCoins(ids)
  const coins = useMemo(() => ids.map((id) => byId.get(id)).filter((c): c is MarketCoin => !!c), [ids, byId])
  const { runners, from, to, error, retry } = useHistory(coins, days)
  const track = useRef<TrackHandle>(null)
  const replay = useReplay(track, 8_000)
  const { step } = replay
  const main = useMemo(() => runners.map((r) => r.id), [runners])
  const order = [...runners].sort((a, b) => b.run[step] - a.run[step])
  const when = (s: number) => momentText(from, to, s)
  const problem = error ?? (coins.length ? null : marketError)

  const rows: [string, (c: MarketCoin) => string][] = [
    ['Price', (c) => price(c.current_price)],
    ['Market cap', (c) => money(c.market_cap)],
    ['Traded today', (c) => money(c.total_volume)],
    ['Rank', (c) => `${c.market_cap_rank ?? 'None'}`],
    ['Record price', (c) => price(c.ath)],
    ['From the record', (c) => percent(c.ath_change_percentage)],
  ]

  return (
    <Page title="Compare">
      <Lead title={order.length > 1 && step > 0 ? <>{order[0].name}<br />is ahead</> : problem ? 'No race yet' : 'Side by side'}>
        {order.length > 1 && step > 0 && <p>By {(order[0].run[step] - order[1].run[step]).toFixed(1)} points over {order[1].name}, {step >= LAST ? 'if both started at zero' : `on ${when(step)}, with both starting at zero`}.</p>}
        {problem && <p role="status">{problem}. <button type="button" className="font-bold underline underline-offset-4" onClick={retry}>Try again</button></p>}
      </Lead>
      <div className="-mx-4 md:-mx-6">
        <Track ref={track} runners={runners} main={main} scale="even" label={`Change of ${runners.map((r) => `${r.name} ${percent(r.run[LAST])}`).join(', ')}`} valueText={price} whenText={when} onPick={(id) => navigate(`/coin/${id}`)} />
      </div>
      <ReplayBar replay={replay} when={when}><Segmented label="Over the last" options={RANGES} value={days} onChange={(d) => { replay.seek(LAST); setDays(d) }} /></ReplayBar>

      <div className="mt-12 overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-left tabular-nums md:table-fixed">
          <thead>
            <tr className="border-b-2 border-ink align-bottom">
              <th scope="col" className="w-24 py-3 pr-3 text-sm font-medium text-ink-soft md:w-44">Coin</th>
              {coins.map((c) => {
                const i = main.indexOf(c.id)
                return (
                  <th key={c.id} scope="col" className="min-w-[126px] py-3 pr-4">
                    <span className="flex items-center gap-2.5 text-lg font-extrabold"><CoinLogo src={c.image} size={26} />{c.name}</span>
                    <svg width="72" height="6" aria-hidden="true" className="mt-3"><path d="M0 3H72" stroke="#171200" strokeWidth="4" strokeDasharray={PATTERNS[Math.max(0, i)]} /></svg>
                    {ids.length > 2 && <button type="button" aria-label={`Remove ${c.name}`} onClick={() => setIds(ids.filter((id) => id !== c.id))} className="mt-1 block h-10 text-sm font-semibold underline underline-offset-4">Remove</button>}
                  </th>
                )
              })}
              {ids.length < MOST && <th scope="col" className="py-3"><Button look="line" onClick={() => openSearch((c) => { if (!ids.includes(c.id)) setIds([...ids, c.id]) })}>Add a coin</Button></th>}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border">
              <th scope="row" className="py-3 pr-4 text-sm font-medium text-ink-soft">{RANGES.find(([d]) => d === days)![1]}</th>
              {coins.map((c) => { const r = runners.find((one) => one.id === c.id); return <td key={c.id} className="py-3 pr-6 text-2xl font-extrabold">{r ? percent(r.run[step]) : '...'}</td> })}
            </tr>
            {rows.map(([label, read]) => (
              <tr key={label} className="border-b border-border">
                <th scope="row" className="py-3 pr-4 text-sm font-medium text-ink-soft">{label}</th>
                {coins.map((c) => <td key={c.id} className="py-3 pr-6 text-lg font-bold">{read(c)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-sm font-medium text-ink-soft">Race up to {MOST} coins. The address keeps your line-up, so you can share it.</p>
    </Page>
  )
}

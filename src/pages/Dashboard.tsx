import { useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Page } from '@/components/Page'
import { MarketMap } from '@/components/race/MarketMap'
import { ReplayBar } from '@/components/race/ReplayBar'
import { Standings } from '@/components/race/Standings'
import { Track, type TrackHandle } from '@/components/race/Track'
import { Facts, Lead, Segmented, SubHead } from '@/components/race/ui'
import { useReplay } from '@/components/race/useReplay'
import { clock, money, percent, price } from '@/lib/format'
import { changeOf, isPegged, totalOf, useMarket, useMood } from '@/lib/market'
import { LAST, momentText, weekRunner, type Runner } from '@/lib/runs'

const VIEWS = [['race', 'Race'], ['map', 'Map']] as const
const FIELD = [['all', 'Everyone'], ['big', 'Ten biggest']] as const

export default function Dashboard() {
  const { coins, at, error } = useMarket()
  const mood = useMood()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'map' ? 'map' : 'race'
  const [field, setField] = useState<'all' | 'big'>('all')
  const [focus, setFocus] = useState<string | null>(null)
  const track = useRef<TrackHandle>(null)
  const replay = useReplay(track)
  const { step } = replay

  const moving = useMemo(() => coins.filter((c) => !isPegged(c)), [coins])
  const runners = useMemo(() => {
    const all = moving.map(weekRunner).filter((r): r is Runner => r !== null)
    return field === 'big' ? all.slice(0, 10) : all
  }, [moving, field])
  const order = useMemo(() => [...runners].sort((a, b) => b.run[step] - a.run[step]), [runners, step])
  const total = useMemo(() => totalOf(coins), [coins])
  const leader = order[0]
  const last = order[order.length - 1]
  const marked = focus ?? (step > 0 ? leader?.id : undefined)
  const main = useMemo(() => (marked ? [marked] : []), [marked])
  const to = at || Date.now()
  const when = (s: number) => momentText(to - LAST * 3_600_000, to, s)
  const rising = moving.filter((c) => changeOf(c, '24h') > 0).length

  const title = view === 'map' && moving.length ? <>{rising} of {moving.length}<br />are up</>
    : leader && step === 0 ? <>Everyone<br />at zero</>
    : leader ? <>{leader.name}<br /><span className="tabular-nums">{percent(leader.run[step])}</span></>
    : error ? 'No prices yet' : 'Lining up'

  const views = <Segmented label="View" options={VIEWS} value={view} onChange={(v) => setParams(v === 'map' ? { view: v } : {}, { replace: true })} />

  return (
    <Page title="Dashboard">
      <Lead title={title}>
        {!coins.length && error && <p role="status">{error}. Trying again every minute.</p>}
        {view === 'map' && total && <p>The top {coins.length} coins are worth {money(total.value)} together, {percent(total.change)} today.</p>}
        {view === 'race' && leader && last && step > 0 && (
          <p>{step >= LAST ? 'Leads the last seven days.' : `In front on ${when(step)}.`} {order.filter((r) => r.run[step] > 0).length} of {order.length} coins are above where they started. {last.name} is last at {percent(last.run[step])}.</p>
        )}
      </Lead>

      {view === 'race' ? (
        <>
          <div className="-mx-4 md:-mx-6">
            <Track
              ref={track}
              runners={runners}
              main={main}
              label={leader ? `Price change of ${order.length} coins over seven days. ${leader.name} leads with ${percent(leader.run[step])}. The full standings are listed below.` : 'Price race'}
              valueText={price}
              whenText={when}
              onPick={(id) => navigate(`/coin/${id}`)}
            />
          </div>
          <ReplayBar replay={replay} when={when}>
            <Segmented label="Who runs" options={FIELD} value={field} onChange={setField} />
            {views}
          </ReplayBar>
        </>
      ) : (
        <MarketMap coins={moving}>{views}</MarketMap>
      )}

      {total && (
        <div className="mt-12">
          <Facts items={[
            [`Top ${coins.length} together`, money(total.value)],
            ['Today', percent(total.change)],
            ['Coins up today', `${rising} of ${moving.length}`],
            ['Fear and greed', mood ? `${mood.value}, ${mood.label.toLowerCase()}` : 'Not available'],
          ]} />
        </div>
      )}

      <SubHead>Standings</SubHead>
      <Standings order={order} step={step} marked={marked} onFocus={setFocus} />
      <p className="mt-6 text-sm font-medium text-ink-soft">{at > 0 && `CoinGecko, ${clock(at)}. `}Top 100 coins without stablecoins. The scale is squeezed at the ends so small moves stay visible. {error}</p>
    </Page>
  )
}

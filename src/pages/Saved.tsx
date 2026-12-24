import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { openSearch } from '@/components/CoinSearch'
import { Page } from '@/components/Page'
import { ReplayBar } from '@/components/race/ReplayBar'
import { Standings } from '@/components/race/Standings'
import { Track, type TrackHandle } from '@/components/race/Track'
import { Button, Lead } from '@/components/race/ui'
import { useReplay } from '@/components/race/useReplay'
import { percent, price } from '@/lib/format'
import { useCoins } from '@/lib/market'
import { LAST, momentText, weekRunner, type Runner } from '@/lib/runs'
import { toggleSaved, useSaved } from '@/lib/watchlist'

export default function Saved() {
  const saved = useSaved()
  const { byId, at, error } = useCoins(saved)
  const navigate = useNavigate()
  const [focus, setFocus] = useState<string | null>(null)
  const track = useRef<TrackHandle>(null)
  const replay = useReplay(track)
  const { step } = replay
  const runners = useMemo(() => saved.map((id) => byId.get(id)).map((c) => (c ? weekRunner(c) : null)).filter((r): r is Runner => r !== null), [saved, byId])
  const order = useMemo(() => [...runners].sort((a, b) => b.run[step] - a.run[step]), [runners, step])
  const leader = order[0]
  const marked = focus ?? leader?.id
  const main = useMemo(() => (marked ? [marked] : []), [marked])
  const to = at || Date.now()
  const when = (s: number) => momentText(to - LAST * 3_600_000, to, s)
  const add = () => openSearch((coin) => { if (!saved.includes(coin.id)) toggleSaved(coin.id) })

  return (
    <Page title="Saved coins">
      <Lead title={!saved.length ? <>Nobody on<br />your team</> : leader ? <>{leader.name}<br /><span className="tabular-nums">{percent(leader.run[step])}</span></> : error ? 'No prices yet' : 'Lining up'}>
        {!saved.length ? <p>Save the coins you care about and they race here, without the other ninety.</p>
          : leader ? <p>{order.length === 1 ? 'Your only saved coin.' : `In front of your ${order.length} saved coins${step >= LAST ? ' this week' : ` on ${when(step)}`}.`}</p>
          : error && <p role="status">{error}. Trying again every minute.</p>}
      </Lead>
      {runners.length > 0 && (
        <>
          <div className="-mx-4 md:-mx-6">
            <Track ref={track} runners={runners} main={main} scale={runners.length > 4 ? 'bent' : 'even'} label={`Your ${order.length} saved coins over seven days. The order is listed below.`} valueText={price} whenText={when} onPick={(id) => navigate(`/coin/${id}`)} />
          </div>
          <ReplayBar replay={replay} when={when}><Button look="line" onClick={add}>Save another coin</Button></ReplayBar>
          <div className="mt-10"><Standings order={order} step={step} marked={marked} onFocus={setFocus} wide={order.length < 6} /></div>
        </>
      )}
      {!saved.length && <Button onClick={add}>Pick a coin</Button>}
    </Page>
  )
}

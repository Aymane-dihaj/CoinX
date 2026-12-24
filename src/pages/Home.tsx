import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Page } from '@/components/Page'
import { ReplayBar } from '@/components/race/ReplayBar'
import { Track, type TrackHandle } from '@/components/race/Track'
import { ButtonLink, Lead } from '@/components/race/ui'
import { useReplay } from '@/components/race/useReplay'
import { useAlerts } from '@/lib/alerts'
import { percent, price, signedMoney } from '@/lib/format'
import { holdingsOf, useBuys } from '@/lib/holdings'
import { isPegged, useCoins } from '@/lib/market'
import { loadNews } from '@/lib/news'
import { LAST, momentText, weekRunner, type Runner } from '@/lib/runs'
import { useSaved } from '@/lib/watchlist'

export default function Home() {
  const navigate = useNavigate()
  const buys = useBuys()
  const saved = useSaved()
  const waiting = useAlerts().filter((a) => !a.hitAt).length
  const { coins, byId, at, error } = useCoins(buys.map((b) => b.coinId))
  const [headline, setHeadline] = useState<string | null>(null)
  useEffect(() => { loadNews().then((s) => setHeadline(s[0]?.title ?? null), () => {}) }, [])
  const track = useRef<TrackHandle>(null)
  const replay = useReplay(track, 9_000)
  const { step, play, reduce } = replay

  const runners = useMemo(() => coins.filter((c) => !isPegged(c)).map(weekRunner).filter((r): r is Runner => r !== null), [coins])
  const leader = useMemo(() => runners.reduce<Runner | null>((best, r) => (!best || r.run[step] > best.run[step] ? r : best), null), [runners, step])
  const main = useMemo(() => (leader && step > 0 ? [leader.id] : []), [leader, step])
  const to = at || Date.now()
  const when = (s: number) => momentText(to - LAST * 3_600_000, to, s)

  // The race runs once when the first prices are in, unless the visitor asked for less motion.
  const started = useRef(false)
  useEffect(() => {
    if (started.current || reduce || !runners.length) return
    started.current = true
    play()
  }, [runners.length, reduce, play])

  const sum = holdingsOf(buys, byId)
  const now = leader && runners.reduce((best, r) => (r.run[LAST] > best.run[LAST] ? r : best))
  const [btc, eth] = ['bitcoin', 'ethereum'].map((id) => runners.find((r) => r.id === id))
  const rows = [
    ['/dashboard', 'Dashboard', now ? `${now.name} leads the week, ${percent(now.run[LAST])}` : 'The week as a race'],
    ['/portfolio', 'Portfolio', sum.holdings.length ? `You are at ${signedMoney(sum.gain)}` : 'What you paid against what it is worth'],
    ['/compare', 'Compare', btc && eth ? `Bitcoin ${percent(btc.run[LAST])}, Ethereum ${percent(eth.run[LAST])}` : 'Up to four coins from the same start'],
    ['/saved', 'Saved', saved.length ? `${saved.length} ${saved.length === 1 ? 'coin' : 'coins'} on your team` : 'A race with only your coins'],
    ['/alerts', 'Alerts', waiting ? `${waiting} waiting for a price` : 'Know when a coin hits your price'],
    ['/latest_news', 'News', headline ?? 'Headlines from three newsrooms'],
  ]

  return (
    <Page title="CoinX">
      <Lead title={<>Every coin<br />starts at zero</>}>
        <p>{error && !coins.length ? `${error}. Trying again every minute.` : leader && step > 0 ? `One week, ${runners.length} coins, live prices. ${step >= LAST ? 'Right now' : `On ${when(step)}`} ${leader.name} is in front with ${percent(leader.run[step])}.` : 'One week, the biggest coins, live prices.'}</p>
        <ButtonLink to="/dashboard" className="mt-5">See the standings</ButtonLink>
      </Lead>
      <div className="-mx-4 md:-mx-6">
        <Track ref={track} runners={runners} main={main} label={leader ? `Price race of ${runners.length} coins over seven days, led by ${leader.name}` : 'Price race'} valueText={price} whenText={when} onPick={(id) => navigate(`/coin/${id}`)} />
      </div>
      <ReplayBar replay={replay} when={when} />

      <nav aria-label="Everything in CoinX" className="on-ink -mx-4 -mb-24 mt-20 bg-ink px-4 py-8 text-track md:-mx-6 md:px-6 md:py-14">
        {rows.map(([path, name, fact]) => (
          <Link key={path} to={path} className="group flex flex-col justify-between gap-x-10 gap-y-2 border-b border-border py-6 last:border-0 hover:bg-track hover:text-ink md:flex-row md:items-baseline md:px-3">
            <span className="headline text-[clamp(2.25rem,6vw,5.25rem)]">{name}</span>
            <span className="max-w-[44ch] text-lg font-medium md:text-right md:text-xl">{fact}</span>
          </Link>
        ))}
      </nav>
    </Page>
  )
}

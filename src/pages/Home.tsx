import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Page } from '@/components/Page'
import { ReplayBar } from '@/components/race/ReplayBar'
import { Track, type TrackHandle } from '@/components/race/Track'
import { ButtonLink, CoinLogo, Lead, SubHead } from '@/components/race/ui'
import { useReplay } from '@/components/race/useReplay'
import { useAlerts } from '@/lib/alerts'
import { percent, price, signedMoney } from '@/lib/format'
import { holdingsOf, useBuys } from '@/lib/holdings'
import { isPegged, useCoins } from '@/lib/market'
import { loadNews } from '@/lib/news'
import { scoreOf, useResults } from '@/lib/picks'
import { front, LAST, momentText, weekRunner, type Runner } from '@/lib/runs'
import { useSaved } from '@/lib/watchlist'

/** Small drawings of the track itself, so the chart needs no legend. */
const Drawing = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 240 96" aria-hidden="true" className="block w-full max-w-[300px]" fill="none" stroke="#171200">
    <path d="M0 56H240V96H0Z" fill="#f0c400" stroke="none" />{children}
  </svg>
)
const START = <path d="M0 56H240" strokeWidth="2" />
const RULES: [string, string, ReactNode][] = [
  ['The line is the start', 'A week ago every coin stood here, at 0%.', <Drawing key="a"><path d="M0 56H240" strokeWidth="5" /></Drawing>],
  ['Up is up, dark is down', 'Above the line a coin gained. In the darker ground it lost.', <Drawing key="b">{START}<path d="M0 56L60 44L110 50L170 24L236 14" strokeWidth="4" /><path d="M0 56L70 66L120 62L180 80L236 84" strokeWidth="4" strokeDasharray="12 7" /></Drawing>],
  ['The thick one leads', 'Every thin line is another coin. Point at one to see its name and price.', <Drawing key="c">{START}<path d="M0 56L50 50L120 58L236 44M0 56L70 62L150 54L236 66M0 56L80 48L160 60L236 78M0 56L90 64L170 44L236 32" strokeOpacity=".4" /><path d="M0 56L60 40L120 46L180 22L236 12" strokeWidth="4" /></Drawing>],
]

export default function Home() {
  const navigate = useNavigate()
  const buys = useBuys()
  const saved = useSaved()
  const score = scoreOf(useResults())
  const waiting = useAlerts().filter((a) => !a.hitAt).length
  const { coins, byId, at, error } = useCoins(buys.map((b) => b.coinId))
  const [headline, setHeadline] = useState<string | null>(null)
  useEffect(() => { loadNews().then((s) => setHeadline(s[0]?.title ?? null), () => {}) }, [])
  const track = useRef<TrackHandle>(null)
  const pairTrack = useRef<TrackHandle>(null)
  const replay = useReplay(track, 9_000)
  const { step, play, reduce } = replay

  const runners = useMemo(() => coins.filter((c) => !isPegged(c)).map(weekRunner).filter((r): r is Runner => r !== null), [coins])
  const leader = useMemo(() => front(runners, step), [runners, step])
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
  const now = front(runners, LAST)
  const pair = useMemo(() => ['bitcoin', 'dogecoin'].map((id) => runners.find((r) => r.id === id)).filter((r): r is Runner => !!r), [runners])
  const pairMain = useMemo(() => pair.map((r) => r.id), [pair])
  const [first, second] = [...pair].sort((a, b) => b.run[LAST] - a.run[LAST])

  const rows = [
    ['/dashboard', 'Dashboard', 'Watch the top 100 coins run their week.', now && `${now.name} leads with ${percent(now.run[LAST])}`],
    ['/compare', 'Compare', 'Race any four coins, and see what your money would be worth.', null],
    ['/play', 'Play', 'Guess who wins a real race from this week.', score.played ? `${score.won} of ${score.played} right so far` : null],
    ['/portfolio', 'Portfolio', 'Add what you bought and see what you made or lost.', sum.holdings.length ? `You are at ${signedMoney(sum.gain)}` : null],
    ['/saved', 'Saved', 'Keep your favourite coins on one track.', saved.length ? `${saved.length} ${saved.length === 1 ? 'coin' : 'coins'} saved` : null],
    ['/alerts', 'Alerts', 'Get told when a coin hits your price.', waiting ? `${waiting} waiting` : null],
    ['/latest_news', 'News', "Read today's crypto headlines.", headline],
  ] as const

  return (
    <Page title="CoinX">
      <Lead title={<>Crypto prices,<br />run as a race</>}>
        <p>CoinX is a free crypto tracker. It puts every coin on the same starting line, so you see at a glance who is really winning. No account needed.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink to="/dashboard">See the full race</ButtonLink>
          <ButtonLink look="line" to="/compare">Compare coins</ButtonLink>
        </div>
      </Lead>
      <p className="min-h-7 pb-2 text-lg font-bold tabular-nums">{error && !coins.length ? `${error}. Trying again every minute.` : leader && step > 0 ? `${step >= LAST ? 'After seven days' : when(step)}: ${leader.name} is in front, ${percent(leader.run[step])}` : 'The last seven days, live prices'}</p>
      <div className="-mx-4 md:-mx-6">
        <Track ref={track} runners={runners} main={main} className="h-[380px] md:h-[min(48vh,500px)]" label={leader ? `Price race of ${runners.length} coins over seven days, led by ${leader.name}` : 'Price race'} valueText={price} whenText={when} onPick={(id) => navigate(`/coin/${id}`)} />
      </div>
      <ReplayBar replay={replay} when={when} />

      <SubHead>How to read it</SubHead>
      <ol className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-3">
        {RULES.map(([name, text, drawing]) => (
          <li key={name}>{drawing}<h3 className="mt-4 text-xl font-extrabold">{name}</h3><p className="mt-1 max-w-[34ch] text-lg font-medium leading-snug">{text}</p></li>
        ))}
      </ol>

      {first && second && (
        <section className="mt-20 grid items-center gap-x-12 gap-y-8 border-t-2 border-ink pt-8 lg:grid-cols-2">
          <div>
            <h2 className="headline text-[clamp(2rem,4.6vw,4.25rem)]">A big price is not a big win</h2>
            <ul className="mt-6">
              {pair.map((r) => (
                <li key={r.id} className="flex items-center gap-3 border-t border-border py-3 text-lg font-semibold tabular-nums">
                  <CoinLogo src={r.image} size={28} />One {r.name} costs {price(r.values[LAST])}<span className="ml-auto text-2xl font-extrabold">{percent(r.run[LAST])}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-[48ch] text-lg font-medium leading-snug">The price alone does not tell you how a coin is doing. From the same start you can see it: {first.name} had the better week, by {(first.run[LAST] - second.run[LAST]).toFixed(1)} points.</p>
          </div>
          <Track ref={pairTrack} runners={pair} main={pairMain} scale="even" className="h-[280px] md:h-[340px]" label={`${first.name} ${percent(first.run[LAST])} against ${second.name} ${percent(second.run[LAST])} this week`} valueText={price} whenText={when} />
        </section>
      )}

      <nav aria-label="Everything in CoinX" className="on-ink -mx-4 -mb-24 mt-20 bg-ink px-4 py-8 text-track md:-mx-6 md:px-6 md:py-14">
        {rows.map(([path, name, what, fact]) => (
          <Link key={path} to={path} className="group flex flex-col justify-between gap-x-10 gap-y-2 border-b border-border py-6 last:border-0 hover:bg-track hover:text-ink md:flex-row md:items-center md:px-3">
            <span className="headline text-[clamp(2.25rem,6vw,5.25rem)]">{name}</span>
            <span className="max-w-[44ch] text-lg font-medium leading-snug md:text-right md:text-xl">{what}{fact && <span className="mt-1 block text-base font-bold">{fact}</span>}</span>
          </Link>
        ))}
      </nav>
    </Page>
  )
}

import { useMemo, useRef } from 'react'
import toast from 'react-hot-toast'
import { Link, useSearchParams } from 'react-router-dom'
import { openSearch } from '@/components/CoinSearch'
import { Page } from '@/components/Page'
import { EmptyLane, Lane, Lanes, LineSample } from '@/components/race/Lane'
import { ReplayBar } from '@/components/race/ReplayBar'
import { Track, type TrackHandle } from '@/components/race/Track'
import { Button, CoinLogo, Lead, Segmented, SubHead } from '@/components/race/ui'
import { useReplay } from '@/components/race/useReplay'
import { dollars, money, percent, price, signedMoney } from '@/lib/format'
import { isPegged, useCoins, type MarketCoin } from '@/lib/market'
import { LAST, momentText, raceStory, useHistory, weekRunner, type Runner } from '@/lib/runs'
import { useSaved } from '@/lib/watchlist'

const RANGES = [[1, 'Day'], [7, 'Week'], [30, 'Month'], [365, 'Year']] as const
const AGO: Record<number, string> = { 1: 'a day ago', 7: 'a week ago', 30: 'a month ago', 365: 'a year ago' }
const MOST = 4
const NOBODY: MarketCoin[] = []

export default function ComparePage() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('coins')
  const ids = useMemo(() => [...new Set((asked ?? 'bitcoin,ethereum').split(',').filter((id) => /^[\w.-]+$/.test(id)))].slice(0, MOST), [asked])
  const days = RANGES.find(([d]) => String(d) === params.get('days'))?.[0] ?? 7
  const typed = params.get('stake') ?? '1000'
  const stake = Math.max(0, Number(typed) || 0)
  // The address holds the whole race, so a copied link opens the same one.
  const put = (name: string, value: string) => setParams((now) => { now.set(name, value); return now }, { replace: true })
  const setIds = (next: string[]) => put('coins', next.join(','))

  const saved = useSaved()
  const { coins: market, byId, unknown, at, error: marketError } = useCoins(ids)
  const coins = useMemo(() => ids.map((id) => byId.get(id)).filter((c): c is MarketCoin => !!c), [ids, byId])
  const complete = coins.length === ids.length
  // The week is already here with the prices. Other ranges cost one request for each coin.
  const week = useMemo(() => {
    const runs = days === 7 && complete ? coins.map(weekRunner) : []
    return runs.length && runs.every((r): r is Runner => r !== null) ? runs : null
  }, [coins, complete, days])
  const history = useHistory(week || !complete ? NOBODY : coins, days)
  const runners = week ?? history.runners
  const to = week ? at : history.to
  const from = week ? at - LAST * 3_600_000 : history.from

  const track = useRef<TrackHandle>(null)
  const replay = useReplay(track, 8_000)
  const { step } = replay
  const main = useMemo(() => runners.map((r) => r.id), [runners])
  const order = useMemo(() => [...runners].sort((a, b) => b.run[step] - a.run[step]), [runners, step])
  const story = useMemo(() => raceStory(runners, step), [runners, step])
  const when = (s: number) => momentText(from, to, s)
  const problem = history.error ?? (coins.length ? null : marketError)
  const racing = order.length > 1 && step > 0
  // The furthest any coin gets from the start, so bars keep one scale during a replay.
  const most = useMemo(() => runners.reduce((far, r) => r.run.reduce((m, v) => Math.max(m, Math.abs(v)), far), 0.01), [runners])

  const pick = (slot: number) => openSearch(({ id }) => {
    if (ids.includes(id)) { toast(`${byId.get(id)?.name ?? 'That coin'} is already in this race`); return }
    setIds(slot < ids.length ? ids.map((old, i) => (i === slot ? id : old)) : [...ids, id])
  })

  const moving = useMemo(() => market.filter((c) => !isPegged(c) && weekRunner(c)), [market])
  const byWeek = useMemo(() => moving.map((c) => weekRunner(c)!).sort((a, b) => b.run[LAST] - a.run[LAST]), [moving])
  const races: [string, () => string[]][] = moving.length < MOST ? [] : [
    ['Four biggest', () => moving.slice(0, MOST).map((c) => c.id)],
    ["Week's best and worst", () => [byWeek[0].id, byWeek[byWeek.length - 1].id]],
    ...(saved.length > 1 ? [['My saved coins', () => saved.slice(0, MOST)] as [string, () => string[]]] : []),
    ['Surprise me', () => [...moving].map((c) => ({ id: c.id, at: Math.random() })).sort((a, b) => a.at - b.at).slice(0, MOST).map((c) => c.id)],
  ]

  const share = async () => {
    const link = window.location.href
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: document.title, url: link })
      else { await navigator.clipboard.writeText(link); toast('Link copied. It opens this exact race.') }
    } catch (reason) { if ((reason as Error).name !== 'AbortError') toast('Copy the link from the address bar') }
  }

  const giant = coins.length > 1 ? [...coins].filter((c) => c.market_cap > 0).sort((a, b) => b.market_cap - a.market_cap)[0] : undefined
  const rows: [string, (c: MarketCoin) => string][] = [
    ['Time in front', (c) => (story.ahead.has(c.id) && racing ? `${story.ahead.get(c.id)!.toFixed(0)}%` : '...')],
    ['Biggest fall on the way', (c) => (story.fall.has(c.id) ? percent(story.fall.get(c.id)!) : '...')],
    ['Price', (c) => price(c.current_price)],
    ['Market cap', (c) => money(c.market_cap)],
    ['Traded today', (c) => money(c.total_volume)],
    ['Record price', (c) => price(c.ath)],
    ['From the record', (c) => percent(c.ath_change_percentage)],
  ]

  return (
    <Page title="Compare">
      <Lead title={racing ? <>{order[0].name}<br />is ahead</> : problem ? 'No race yet' : ids.length < 2 ? <>Pick your<br />runners</> : step === 0 ? <>On the<br />line</> : 'Lining up'}>
        <p>Pick up to four coins. They all start at zero, so you see which one went up more, whatever it costs.</p>
        {racing && <p className="mt-2 font-bold">{order[0].name} leads {order[1].name} by {(order[0].run[step] - order[1].run[step]).toFixed(1)} points{step < LAST && ` on ${when(step)}`}.</p>}
        {problem && <p role="status" className="mt-2 font-bold">{problem}. Trying again by itself. {history.error && days !== 7 && <button type="button" className="underline underline-offset-4" onClick={() => put('days', '7')}>Show the week for now</button>}</p>}
      </Lead>

      <Lanes label="Coins in this race">
        {ids.map((id, i) => {
          const c = byId.get(id)
          const r = runners.find((one) => one.id === id)
          return <Lane key={id} index={i} name={c?.name ?? (unknown.includes(id) ? 'Not found' : 'Loading')} image={c?.image ?? '/logo.svg'} value={r ? percent(r.run[step]) : undefined} action="Change" onClick={() => pick(i)} onRemove={() => setIds(ids.filter((one) => one !== id))} />
        })}
        {ids.length < MOST && <EmptyLane onClick={() => pick(ids.length)}>Add a coin</EmptyLane>}
      </Lanes>
      {races.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-x-6 text-[15px] font-semibold">
          <span>Or try</span>
          {races.map(([name, line]) => <button key={name} type="button" onClick={() => { replay.seek(LAST); setIds(line()) }} className="h-11 underline underline-offset-4">{name}</button>)}
        </p>
      )}

      <div className="relative -mx-4 mt-2 md:-mx-6">
        <Track ref={track} runners={runners} main={main} scale="even" className="h-[340px] md:h-[min(36vh,440px)]" label={runners.length ? `Change of ${runners.map((r) => `${r.name} ${percent(r.run[LAST])}`).join(', ')}` : 'Empty track'} valueText={price} whenText={when} />
        {!runners.length && !problem && <p role="status" className="absolute inset-0 grid place-items-center px-4 text-center text-lg font-semibold">{ids.length ? unknown.length ? 'CoinGecko has no price for one of these coins. Change it above.' : 'Drawing the track' : 'Add a coin to start'}</p>}
      </div>
      <ReplayBar replay={replay} when={when}>
        <Segmented label="Over the last" options={RANGES} value={days} onChange={(d) => { replay.seek(LAST); put('days', String(d)) }} />
        <Button look="line" onClick={share}>Share this race</Button>
      </ReplayBar>

      {order.length > 0 && (
        <section>
          <SubHead>What if you had put in</SubHead>
          <label className="mt-4 flex w-fit items-center gap-3 text-lg font-semibold">
            <span className="flex h-14 items-center border-2 border-ink px-3 text-2xl font-extrabold">$<input type="number" inputMode="decimal" min="0" step="any" value={typed} onChange={(e) => put('stake', e.target.value)} className="h-full w-32 bg-transparent pl-1 tabular-nums outline-none" /></span>
            in each, {AGO[days]}
          </label>
          <ol className="mt-6">
            {order.map((r) => {
              const worth = stake * (1 + r.run[step] / 100)
              return (
                <li key={r.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 border-t border-border py-3 md:grid-cols-[220px_1fr_auto]">
                  <span className="flex min-w-0 items-center gap-3 text-lg font-bold"><CoinLogo src={r.image} size={28} /><span className="truncate">{r.name}</span></span>
                  {/* The middle is what you put in. Right of it is gain, left of it is loss. */}
                  <span aria-hidden="true" className="relative order-last col-span-2 h-5 md:order-none md:col-span-1">
                    <span className="absolute inset-y-0 left-0 w-1/2 bg-under" />
                    <span className="absolute inset-y-0 left-1/2 w-1/2 origin-left bg-ink" style={{ transform: `scaleX(${r.run[step] / most})` }} />
                    <span className="absolute -inset-y-1 left-1/2 -ml-px w-0.5 bg-ink" />
                  </span>
                  <span className="text-right tabular-nums md:min-w-[230px]"><span className="text-2xl font-extrabold">{dollars(worth)}</span> <span className="font-semibold">{signedMoney(worth - stake)}</span></span>
                </li>
              )
            })}
          </ol>
          <p className="border-t border-border pt-3 text-sm font-medium text-ink-soft">{step >= LAST ? 'Worth now' : `Worth on ${when(step)}`}, before any trading fees. Press Replay to watch it move.</p>
        </section>
      )}

      {coins.length > 0 && (
        <section>
          <SubHead>How the race went</SubHead>
          {racing && <p className="mt-4 text-lg font-medium">{story.changes ? `The lead changed ${story.changes} ${story.changes === 1 ? 'time' : 'times'}.` : `${order[0].name} was in front the whole way.`}</p>}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-left tabular-nums md:table-fixed">
              <thead>
                <tr className="border-b-2 border-ink align-bottom">
                  <th scope="col" className="w-28 whitespace-normal py-3 pr-3 text-sm font-medium text-ink-soft md:w-52">Coin</th>
                  {coins.map((c) => (
                    <th key={c.id} scope="col" className="min-w-[126px] py-3 pr-4">
                      <Link to={`/coin/${c.id}`} className="flex items-center gap-2.5 text-lg font-extrabold underline-offset-4 hover:underline"><CoinLogo src={c.image} size={26} />{c.name}</Link>
                      <LineSample index={ids.indexOf(c.id)} className="mt-3 max-w-[72px]" />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, read]) => (
                  <tr key={label} className="border-b border-border">
                    <th scope="row" className="max-w-28 whitespace-normal py-3 pr-4 text-sm font-medium text-ink-soft md:max-w-none">{label}</th>
                    {coins.map((c) => <td key={c.id} className="py-3 pr-6 text-lg font-bold">{read(c)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {giant && (
        <section>
          <SubHead>If they were as big as {giant.name}</SubHead>
          <ul className="mt-5">
            {coins.filter((c) => c.id !== giant.id && c.market_cap > 0).map((c) => {
              const times = giant.market_cap / c.market_cap
              return (
                <li key={c.id} className="flex items-center gap-x-4 border-t border-border py-4 text-lg font-medium">
                  <CoinLogo src={c.image} size={28} />
                  <span>One {c.name} would cost <strong className="text-2xl font-extrabold tabular-nums">{price(c.current_price * times)}</strong>, {times >= 100 ? Math.round(times).toLocaleString('en-US') : times.toFixed(1)} times today's price.</span>
                </li>
              )
            })}
          </ul>
          <p className="border-t border-border pt-3 text-sm font-medium text-ink-soft">Same number of coins, total value of {giant.name} ({money(giant.market_cap)}). It shows the size gap. It is not a forecast.</p>
        </section>
      )}
    </Page>
  )
}

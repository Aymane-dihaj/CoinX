import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { EvilAreaChart } from '@/components/evilcharts/charts/recharts-area-chart'
import { SaveButton } from '@/components/SaveButton'
import { SiteNav } from '@/components/SiteNav'
import { clock, money, percent, price } from '@/lib/format'
import { changeOf, isPegged, useGecko, useMarket, useMood, totalOf, useTrending, weekOf, type MarketCoin } from '@/lib/market'
import { cn } from '@/lib/utils'
import { toggleSaved, useSaved } from '@/lib/watchlist'

const THEME = {
  '--background': '#f3f4f5', '--foreground': '#14171b', '--card': '#ffffff', '--muted': '#e8eaec', '--muted-foreground': '#5a6169',
  '--border': '#dcdfe2', '--popover': '#ffffff', '--popover-foreground': '#14171b', '--ring': '#14171b', '--up': '#08754a', '--down': '#bd2c1c',
} as CSSProperties

const { Area, Grid, Tooltip, XAxis, YAxis } = EvilAreaChart
const LISTS = ['All', 'Saved', 'Rising', 'Falling'] as const
const RANGES = [[1, '1 day'], [7, '1 week'], [30, '1 month'], [365, '1 year']] as const
const tone = (n: number) => (n >= 0 ? 'text-up' : 'text-down')

/** A plain path: 100 of these sit in the list, so they must cost nothing. */
const Trace = memo(function Trace({ values, up }: { values: number[]; up: boolean }) {
  const points = values.filter((_, i) => i % 6 === 0)
  const low = Math.min(...points)
  const span = Math.max(...points) - low || 1
  const d = points.map((v, i) => `${i ? 'L' : 'M'}${((i / (points.length - 1)) * 64).toFixed(1)} ${(22 - ((v - low) / span) * 20).toFixed(1)}`).join('')
  return <svg width="64" height="24" aria-hidden="true" className={up ? 'text-up' : 'text-down'}><path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
})

const Row = memo(function Row({ coin, active, onPick }: { coin: MarketCoin; active: boolean; onPick: (id: string) => void }) {
  const day = changeOf(coin, '24h')
  return (
    <button
      type="button"
      data-row={coin.id}
      aria-current={active || undefined}
      onClick={() => onPick(coin.id)}
      className={cn('grid w-full grid-cols-[24px_1fr_64px_92px] items-center gap-3 px-4 py-2.5 text-left', active ? 'bg-[#FFD700]' : 'hover:bg-muted')}
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 56px' }}
    >
      <img src={coin.image.replace('/large/', '/small/')} alt="" width={24} height={24} loading="lazy" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{coin.name}</span>
        <span className={cn('block text-xs uppercase', active ? 'text-foreground' : 'text-muted-foreground')}>{coin.symbol}</span>
      </span>
      <Trace values={weekOf(coin)} up={changeOf(coin, '7d') >= 0} />
      <span className="text-right tabular-nums">
        <span className="block text-sm font-medium">{price(coin.current_price)}</span>
        <span className={cn('block text-xs font-medium', active ? 'text-foreground' : tone(day))}>{percent(day)}</span>
      </span>
    </button>
  )
})

function Chart({ coin }: { coin: MarketCoin }) {
  const [days, setDays] = useState<number>(7)
  // The week already came with the list, so the first chart costs no extra request.
  const { data, error } = useGecko<{ prices: [number, number][] }>(days === 7 ? null : `/coins/${coin.id}/market_chart?vs_currency=usd&days=${days}`)
  const rows = useMemo(() => {
    const week = weekOf(coin)
    const now = Date.now()
    const raw: [number, number][] = days === 7 ? week.map((v, i) => [now - (week.length - 1 - i) * 3_600_000, v]) : data?.prices ?? []
    const every = Math.max(1, Math.ceil(raw.length / 240))
    const format: Intl.DateTimeFormatOptions = days === 1 ? { hour: '2-digit', minute: '2-digit' } : days === 7 ? { weekday: 'short', hour: '2-digit' } : { day: 'numeric', month: 'short' }
    const write = new Intl.DateTimeFormat([], format)
    return raw.filter((_, i) => i % every === 0 || i === raw.length - 1).map(([t, value]) => ({ time: write.format(t), value }))
  }, [coin, days, data])
  const change = rows.length > 1 ? (rows[rows.length - 1].value / rows[0].value - 1) * 100 : 0
  const color = change >= 0 ? '#08754a' : '#bd2c1c'
  const config = { value: { label: 'Price', colors: { light: [color], dark: [color] } } }

  return (
    <section aria-label={`${coin.name} price chart`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Chart range" className="flex gap-1 text-sm">
          {RANGES.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)} className={cn('h-9 rounded-md px-3', days === value ? 'bg-foreground font-semibold text-background' : 'text-muted-foreground hover:bg-muted')}>{label}</button>
          ))}
        </div>
        {rows.length > 1 && <p className={cn('text-sm font-medium tabular-nums', tone(change))}>{percent(change, 2)} over this chart</p>}
      </div>
      <div className="mt-4 h-[240px] md:h-[340px]">
        {rows.length ? (
          <EvilAreaChart key={`${coin.id}${days}`} data={rows} config={config} curveType="monotone" animationType="none" className="!aspect-auto h-full w-full" chartProps={{ margin: { left: 0, right: 0, top: 8, bottom: 0 } }}>
            <Grid vertical={false} />
            <XAxis dataKey="time" minTickGap={56} tickLine={false} axisLine={false} />
            <YAxis domain={['auto', 'auto']} width={68} orientation="right" tickLine={false} axisLine={false} tickFormatter={(v: number) => price(v)} />
            <Tooltip />
            <Area dataKey="value" strokeVariant="solid" strokeWidth={2} variant="gradient" />
          </EvilAreaChart>
        ) : <p role="status" className="grid h-full place-items-center text-sm text-muted-foreground">{error ? `${error}. Wait a minute, then pick the range again.` : 'Loading the chart'}</p>}
      </div>
    </section>
  )
}

export default function Desk() {
  const { coins, at, error } = useMarket()
  const total = useMemo(() => totalOf(coins), [coins])
  const mood = useMood()
  const trending = useTrending()
  const saved = useSaved()
  const [list, setList] = useState<(typeof LISTS)[number]>('All')
  const [picked, setPicked] = useState('bitcoin')
  const listRef = useRef<HTMLDivElement>(null)

  const moving = useMemo(() => coins.filter((c) => !isPegged(c)).sort((a, b) => changeOf(b, '24h') - changeOf(a, '24h')), [coins])
  const rows = useMemo(() => {
    if (list === 'Saved') return coins.filter((c) => saved.includes(c.id))
    if (list === 'Rising') return moving.filter((c) => changeOf(c, '24h') > 0)
    if (list === 'Falling') return moving.filter((c) => changeOf(c, '24h') < 0).reverse()
    return coins
  }, [coins, moving, list, saved])
  const coin = coins.find((c) => c.id === picked) ?? coins[0]

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const at = event.target as HTMLElement
      if (event.ctrlKey || event.metaKey || event.altKey || at.closest('input,textarea,select,dialog,[data-fr],[role="application"],.recharts-surface')) return
      if (event.key === 's' && coin) toggleSaved(coin.id)
      const step = event.key === 'ArrowDown' || event.key === 'j' ? 1 : event.key === 'ArrowUp' || event.key === 'k' ? -1 : 0
      if (!step || !rows.length) return
      event.preventDefault()
      const next = rows[Math.min(rows.length - 1, Math.max(0, rows.findIndex((c) => c.id === picked) + step))]
      setPicked(next.id)
      const row = listRef.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(next.id)}"]`)
      const box = listRef.current
      if (row && box && box.scrollHeight > box.clientHeight) {
        const top = row.offsetTop - box.offsetTop
        if (top < box.scrollTop) box.scrollTop = top
        else if (top + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + row.offsetHeight - box.clientHeight
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rows, picked, coin])

  const spread = coin?.high_24h != null && coin.low_24h != null && coin.high_24h > coin.low_24h ? Math.min(1, Math.max(0, (coin.current_price - coin.low_24h) / (coin.high_24h - coin.low_24h))) : null

  return (
    <div style={THEME} className="min-h-dvh bg-background pb-24 font-sora text-foreground lg:flex lg:h-dvh lg:flex-col lg:pb-0">
      <SiteNav className="border-b border-border bg-card" mark="#b08d00" />
      <div className="max-lg:flex max-lg:flex-col lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)_280px]">
        <section aria-label="Coins" className="order-1 flex flex-col border-border bg-card max-lg:mt-3 max-lg:border-y lg:min-h-0 lg:border-r">
          <div role="group" aria-label="Which coins" className="flex gap-1 border-b border-border p-2 text-sm">
            {LISTS.map((name) => (
              <button key={name} type="button" aria-pressed={list === name} onClick={() => setList(name)} className={cn('h-9 flex-1 rounded-md', list === name ? 'bg-muted font-semibold' : 'text-muted-foreground hover:text-foreground')}>{name}</button>
            ))}
          </div>
          <div ref={listRef} className="max-lg:max-h-[480px] overflow-y-auto overscroll-contain lg:min-h-0 lg:flex-1">
            {rows.map((c) => <Row key={c.id} coin={c} active={c.id === coin?.id} onPick={setPicked} />)}
            {!rows.length && <p className="p-6 text-sm text-muted-foreground">{list === 'Saved' ? 'Nothing saved yet. Pick a coin and press the star.' : error ?? 'Loading coins'}</p>}
          </div>
          <p className="hidden border-t border-border px-4 py-3 text-xs text-muted-foreground lg:block">Up and down arrows move, S saves</p>
        </section>

        <main className="order-first bg-card p-4 md:p-8 lg:order-2 lg:overflow-y-auto">
          {coin ? (
            <>
              <div className="flex items-start gap-4">
                <img src={coin.image} alt="" width={48} height={48} />
                <div className="min-w-0">
                  <h1 className="truncate text-xl font-semibold">{coin.name}</h1>
                  <p className="text-sm uppercase text-muted-foreground">{coin.symbol}</p>
                </div>
                <SaveButton id={coin.id} name={coin.name} className="ml-auto border border-border" />
                <Link to={`/coin/${coin.id}`} className="grid h-10 place-items-center rounded-md border border-border px-4 text-sm font-medium hover:bg-muted">Details</Link>
              </div>
              <p className="mt-6 flex flex-wrap items-baseline gap-x-4 tabular-nums">
                <span className="text-4xl font-semibold tracking-tight md:text-6xl">{price(coin.current_price)}</span>
                <span className={cn('text-lg font-medium', tone(changeOf(coin, '24h')))}>{percent(changeOf(coin, '24h'), 2)} today</span>
              </p>
              <div className="mt-8"><Chart coin={coin} /></div>
              <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border pt-6 text-sm md:grid-cols-4">
                {[['Market cap', money(coin.market_cap)], ['Traded today', money(coin.total_volume)], ['Rank', `Number ${coin.market_cap_rank}`], ['From its record', percent(coin.ath_change_percentage)]].map(([label, value]) => (
                  <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 text-base font-semibold tabular-nums">{value}</dd></div>
                ))}
              </dl>
              {spread !== null && (
                <div className="mt-6 text-sm">
                  <p className="text-muted-foreground">Where the price sits in today's range</p>
                  <div className="relative mt-3 h-1.5 rounded-full bg-muted"><span className="absolute -top-1 h-3.5 w-1.5 -translate-x-1/2 rounded-sm bg-foreground" style={{ left: `${spread * 100}%` }} /></div>
                  <p className="mt-2 flex justify-between font-medium tabular-nums"><span>{price(coin.low_24h!)}</span><span>{price(coin.high_24h!)}</span></p>
                </div>
              )}
            </>
          ) : <p role="status" className="grid h-60 place-items-center text-muted-foreground">{error ?? 'Loading the market'}</p>}
        </main>

        <aside aria-label="Market today" className="order-3 border-border p-5 text-sm max-xl:hidden xl:overflow-y-auto xl:border-l">
          {total && <><h2 className="text-muted-foreground">Top {coins.length} together</h2><p className="mt-1 text-2xl font-semibold tabular-nums">{money(total.value)}</p><p className={cn('font-medium', tone(total.change))}>{percent(total.change)} today</p></>}
          {mood && (
            <div className="mt-7">
              <h2 className="text-muted-foreground">Fear and greed</h2>
              <p className="mt-1 text-2xl font-semibold">{mood.label}</p>
              <div className="relative mt-3 h-1.5 rounded-full bg-muted"><span className="absolute -top-1 h-3.5 w-1.5 -translate-x-1/2 rounded-sm bg-foreground" style={{ left: `${mood.value}%` }} /></div>
              <p className="mt-2 flex justify-between text-xs text-muted-foreground"><span>Fear</span><span className="font-semibold text-foreground">{mood.value}</span><span>Greed</span></p>
            </div>
          )}
          <h2 className="mt-7 text-muted-foreground">Biggest moves today</h2>
          <ul className="mt-2">
            {[...moving.slice(0, 4), ...moving.slice(-3)].map((c) => (
              <li key={c.id}><button type="button" onClick={() => setPicked(c.id)} className="flex w-full items-center gap-2.5 rounded-md py-2 hover:bg-muted">
                <img src={c.image.replace('/large/', '/small/')} alt="" width={20} height={20} /><span className="truncate font-medium">{c.name}</span><span className={cn('ml-auto font-medium tabular-nums', tone(changeOf(c, '24h')))}>{percent(changeOf(c, '24h'))}</span>
              </button></li>
            ))}
          </ul>
          {trending.length > 0 && <>
            <h2 className="mt-7 text-muted-foreground">People are searching for</h2>
            <ul className="mt-2">
              {trending.slice(0, 5).map((c) => <li key={c.id}><Link to={`/coin/${c.id}`} className="flex items-center gap-2.5 rounded-md py-2 hover:bg-muted"><img src={c.small} alt="" width={20} height={20} className="rounded-full" /><span className="truncate font-medium">{c.name}</span></Link></li>)}
            </ul>
          </>}
          {at > 0 && <p className="mt-7 text-xs text-muted-foreground">CoinGecko, {clock(at)}. {error}</p>}
        </aside>
      </div>
    </div>
  )
}

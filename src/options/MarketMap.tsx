import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkline } from '@/components/charts/sparkline'
import { Treemap } from '@/components/charts/treemap'
import type { TreemapTile } from '@/components/charts/treemap/model'
import { TreemapPlot } from '@/components/charts/treemap/plot'
import { TreemapTooltip } from '@/components/charts/treemap/tooltip'
import { SaveButton } from '@/components/SaveButton'
import { SiteNav } from '@/components/SiteNav'
import { clock, money, percent, price } from '@/lib/format'
import { changeOf, isPegged, useMarket, useMood, totalOf, weekOf, type MarketCoin, type Span } from '@/lib/market'
import { cn } from '@/lib/utils'

// On touch the panel says the same thing, so the tooltip would only cover it.
const canHover = matchMedia('(hover: hover)').matches
const SPANS: [Span, string, number][] = [['1h', 'Hour', 2], ['24h', 'Day', 7], ['7d', 'Week', 15]]

/** Grey at zero, full colour at the limit. The number is always printed too, so colour is never the only signal. */
function heat(change: number, limit: number) {
  const strength = Math.min(1, Math.abs(change) / limit) ** 0.7
  return `color-mix(in oklab, ${change >= 0 ? '#0b8a5a' : '#c23a2e'} ${Math.round(strength * 100)}%, #33373d)`
}

function Detail({ coin, onClose }: { coin: MarketCoin; onClose: () => void }) {
  const day = changeOf(coin, '24h')
  const rows = [
    ['Market cap', money(coin.market_cap)],
    ['Traded today', money(coin.total_volume)],
    ['Today, low to high', coin.low_24h != null && coin.high_24h != null ? `${price(coin.low_24h)} to ${price(coin.high_24h)}` : 'Unknown'],
    ['Below its record', `${percent(coin.ath_change_percentage)} from ${price(coin.ath)}`],
  ]
  return (
    <aside aria-label={coin.name} className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-border bg-popover p-5 pb-8 shadow-2xl md:static md:z-auto md:w-[320px] md:shrink-0 md:rounded-xl md:border md:pb-5 md:shadow-none">
      <div className="flex items-center gap-3">
        <img src={coin.image} alt="" width={40} height={40} />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{coin.name}</h2>
          <p className="text-sm uppercase text-muted-foreground">{coin.symbol}, number {coin.market_cap_rank}</p>
        </div>
        <SaveButton id={coin.id} name={coin.name} className="ml-auto text-primary" />
        <button type="button" onClick={onClose} className="h-10 text-sm text-muted-foreground hover:text-foreground">Close</button>
      </div>
      <p className="mt-5 text-3xl font-semibold tabular-nums">{price(coin.current_price)}</p>
      <p className={cn('mt-1 text-sm font-medium tabular-nums', day >= 0 ? 'text-up' : 'text-down')}>{percent(day, 2)} today</p>
      <Sparkline className="mt-5" data={weekOf(coin)} label={`${coin.name}, last 7 days`} variant="area" height={72} color={changeOf(coin, '7d') >= 0 ? 'var(--up)' : 'var(--down)'} formatValue={price} />
      <p className="mt-1 text-xs text-muted-foreground">Last 7 days, {percent(changeOf(coin, '7d'))}</p>
      <dl className="mt-5 hidden gap-3 text-sm md:grid">
        {rows.map(([label, value]) => (
          <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-medium tabular-nums">{value}</dd></div>
        ))}
      </dl>
      <Link to={`/coin/${coin.id}`} className="mt-5 grid h-11 place-items-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">Open {coin.name}</Link>
    </aside>
  )
}

export default function MarketMap() {
  const { coins, at, error } = useMarket()
  const total = useMemo(() => totalOf(coins), [coins])
  const mood = useMood()
  const [span, setSpan] = useState<Span>('24h')
  const [pegged, setPegged] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)

  const limit = SPANS.find(([s]) => s === span)![2]
  const shown = useMemo(() => coins.filter((c) => c.market_cap > 0 && (pegged || !isPegged(c))), [coins, pegged])
  const byId = useMemo(() => new Map(shown.map((c) => [c.id, c])), [shown])
  const nodes = useMemo(() => shown.map((coin) => ({
    id: coin.id,
    label: coin.name,
    // Square root of the market cap. True area would give Bitcoin over half the screen.
    value: Math.sqrt(coin.market_cap),
    color: heat(changeOf(coin, span), limit),
    description: `${price(coin.current_price)}, ${percent(changeOf(coin, span))}`,
  })), [shown, span, limit])
  const rising = shown.filter((c) => changeOf(c, span) > 0).length
  const coin = selected ? byId.get(selected) : undefined

  const renderTile = useCallback((tile: TreemapTile) => {
    const c = byId.get(tile.id)
    if (!c) return null
    const side = Math.min(tile.width, tile.height)
    if (side < 34 || tile.width < Math.max(46, c.symbol.length * 8.5 + 8)) {
      return <span className="grid h-full place-items-center"><img src={c.image.replace('/large/', '/small/')} alt="" className="size-4" /></span>
    }
    const roomy = side > 110
    return (
      <span className={cn('flex h-full flex-col overflow-hidden', roomy ? 'justify-between p-3.5' : side < 54 ? 'items-center justify-center' : 'justify-between p-2')}>
        <span className="flex min-w-0 items-center gap-1.5">
          {(roomy || tile.width > 84) && <img src={c.image.replace('/large/', '/small/')} alt="" className={roomy ? 'size-7' : 'size-4'} />}
          <span className={cn('truncate font-semibold uppercase', roomy ? 'text-lg' : 'text-[11px]')}>{c.symbol}</span>
        </span>
        <span className="tabular-nums">
          {roomy && <span className="block text-sm opacity-85">{price(c.current_price)}</span>}
          <span className={cn('block font-medium', side > 220 ? 'text-5xl tracking-tight' : roomy ? 'text-2xl' : 'text-[11px]')}>{percent(changeOf(c, span))}</span>
        </span>
      </span>
    )
  }, [byId, span])

  return (
    <div className="flex min-h-dvh flex-col bg-background font-sora text-foreground">
      <SiteNav />
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-4 pb-4 md:px-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            {shown.length ? `${rising} of ${shown.length} coins are up` : 'Loading the market'}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {total && <>Top {coins.length} coins together: {money(total.value)}, {percent(total.change)} today. </>}
            {mood && <>Mood: {mood.label.toLowerCase()}, {mood.value} out of 100.</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex h-10 cursor-pointer items-center gap-2 text-muted-foreground">
            <input type="checkbox" checked={pegged} onChange={(e) => setPegged(e.target.checked)} className="size-4 accent-[#FFD700]" />
            Show stablecoins
          </label>
          <div role="group" aria-label="Change over" className="flex rounded-lg bg-muted p-1">
            {SPANS.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={span === value} onClick={() => setSpan(value)} className={cn('h-8 rounded-md px-4 transition-colors', span === value ? 'bg-foreground font-semibold text-background' : 'text-muted-foreground hover:text-foreground')}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      <main className="flex min-h-0 flex-1 gap-3 px-2 md:px-6">
        <div
          className="flex min-w-0 flex-1"
          onClick={(event) => {
            const id = (event.target as HTMLElement).closest<HTMLElement>('[data-treemap-tile]')?.dataset.treemapTile
            if (id) setSelected(id)
          }}
        >
          {shown.length ? (
            <Treemap data={nodes} label="Market map" className="flex flex-1 space-y-0">
              <TreemapPlot
                className="h-[max(520px,calc(100dvh-250px))] md:h-[calc(100dvh-210px)] md:min-h-[480px]"
                tileClassName="border-[1.5px]"
                renderTile={renderTile}
              />
              {canHover && <TreemapTooltip>
                {(item) => {
                  const c = byId.get(item.id)
                  return c && (
                    <span className="grid gap-0.5 text-xs">
                      <span className="font-semibold">{c.name}</span>
                      <span className="tabular-nums">{price(c.current_price)}, {percent(changeOf(c, span))}</span>
                      <span className="opacity-70">{money(c.market_cap)} market cap</span>
                    </span>
                  )
                }}
              </TreemapTooltip>}
            </Treemap>
          ) : (
            <p role="status" className="grid min-h-[480px] flex-1 place-items-center rounded-lg bg-card text-muted-foreground">{error ? `${error}. Trying again every minute.` : 'Getting prices'}</p>
          )}
        </div>
        {coin && <Detail coin={coin} onClose={() => setSelected(null)} />}
      </main>
      <p className="px-4 pb-24 pt-3 text-xs text-muted-foreground md:px-6">
        Bigger tile, bigger coin (square root of market cap). {at > 0 && <>Prices from CoinGecko at {clock(at)}{error ? `. ${error}, showing the last prices we have` : ''}.</>}
      </p>
    </div>
  )
}

import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Treemap } from '@/components/charts/treemap'
import type { TreemapTile } from '@/components/charts/treemap/model'
import { TreemapPlot } from '@/components/charts/treemap/plot'
import { TreemapTooltip } from '@/components/charts/treemap/tooltip'
import { money, percent, price } from '@/lib/format'
import { changeOf, type MarketCoin, type Span } from '@/lib/market'
import { cn } from '@/lib/utils'
import { CoinLogo, Segmented } from './ui'

const SPANS = [['1h', 'Hour'], ['24h', 'Day'], ['7d', 'Week']] as const
const LIMIT: Record<Span, number> = { '1h': 2, '24h': 7, '7d': 15 }
const canHover = matchMedia('(hover: hover)').matches

/** Rising coins turn pale, falling coins turn to ink. Same rule as the track: dark means below the line. */
function shade(change: number, limit: number) {
  const strength = Math.min(1, Math.abs(change) / limit) ** 0.8
  if (change > -0.05) return { color: `color-mix(in oklab, #fff6c9 ${Math.round(strength * 100)}%, #f0c400)`, textColor: '#171200' }
  // Skip the muddy middle, where neither text colour can be read.
  return { color: `color-mix(in oklab, #171200 ${Math.round(58 + strength * 42)}%, #f0c400)`, textColor: '#FFD700' }
}

export function MarketMap({ coins, children }: { coins: MarketCoin[]; children?: ReactNode }) {
  const navigate = useNavigate()
  const [span, setSpan] = useState<Span>('24h')
  const byId = useMemo(() => new Map(coins.map((c) => [c.id, c])), [coins])
  const nodes = useMemo(() => coins.filter((c) => c.market_cap > 0).map((coin) => ({
    id: coin.id,
    label: coin.name,
    // Square root of the market cap. True area would give Bitcoin over half the screen.
    value: Math.sqrt(coin.market_cap),
    description: `${price(coin.current_price)}, ${percent(changeOf(coin, span))}`,
    ...shade(changeOf(coin, span), LIMIT[span]),
  })), [coins, span])

  const renderTile = useCallback((tile: TreemapTile) => {
    const c = byId.get(tile.id)
    if (!c) return null
    const side = Math.min(tile.width, tile.height)
    if (side < 34 || tile.width < Math.max(46, c.symbol.length * 8.5 + 10)) {
      return <span className="grid h-full place-items-center"><CoinLogo src={c.image} size={16} /></span>
    }
    const roomy = side > 110
    return (
      <span className={cn('flex h-full flex-col overflow-hidden', roomy ? 'justify-between p-3.5' : side < 54 ? 'items-center justify-center' : 'justify-between p-2')}>
        <span className="flex min-w-0 items-center gap-1.5">
          {(roomy || tile.width > 84) && <CoinLogo src={c.image} size={roomy ? 26 : 16} />}
          <span className={cn('truncate font-bold uppercase', roomy ? 'text-lg' : 'text-xs')}>{c.symbol}</span>
        </span>
        <span className="tabular-nums">
          {roomy && <span className="block text-sm font-medium">{price(c.current_price)}</span>}
          <span className={cn('block', side > 220 ? 'headline text-5xl' : roomy ? 'text-2xl font-extrabold' : 'text-xs font-semibold')}>{percent(changeOf(c, span))}</span>
        </span>
      </span>
    )
  }, [byId, span])

  return (
    <section aria-label="Market map">
      {/* Each tile is a button of its own, so this only listens for what bubbles up from them. */}
      <div onClick={(event) => {
        const id = (event.target as HTMLElement).closest<HTMLElement>('[data-treemap-tile]')?.dataset.treemapTile
        if (id) navigate(`/coin/${id}`)
      }}>
        <Treemap data={nodes} label="Market map" className="space-y-0">
          <TreemapPlot className="h-[620px] rounded-none md:h-[min(66vh,680px)]" tileClassName="border border-track" renderTile={renderTile} />
          {canHover && (
            <TreemapTooltip className="on-ink rounded-none border-0 bg-ink text-track">
              {(item) => {
                const c = byId.get(item.id)
                return c && (
                  <span className="grid gap-0.5 text-sm">
                    <span className="font-bold">{c.name} {percent(changeOf(c, span))}</span>
                    <span className="tabular-nums">{price(c.current_price)}, {money(c.market_cap)} market cap</span>
                  </span>
                )
              }}
            </TreemapTooltip>
          )}
        </Treemap>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-4"><Segmented label="Change over" options={SPANS} value={span} onChange={setSpan} />{children}</div>
        <p className="text-sm font-medium text-ink-soft">Pale tiles rise, dark tiles fall. Bigger tile, bigger coin (square root of market cap).</p>
      </div>
    </section>
  )
}

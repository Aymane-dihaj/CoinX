import { Link } from 'react-router-dom'
import { SaveButton } from '@/components/SaveButton'
import { percent, price } from '@/lib/format'
import type { Runner } from '@/lib/runs'
import { cn } from '@/lib/utils'
import { CoinLogo } from './ui'

/** The order of the race at one moment. */
export function Standings({ order, step, marked, onFocus, wide = false }: { order: Runner[]; step: number; marked?: string; onFocus?: (id: string | null) => void; wide?: boolean }) {
  return (
    <ol className={cn('mt-5 gap-x-10', !wide && 'md:columns-2 xl:columns-3')}>
      {order.map((r, i) => (
        <li key={r.id} onPointerEnter={() => onFocus?.(r.id)} onPointerLeave={() => onFocus?.(null)} className={cn('flex break-inside-avoid items-center gap-3 border-t border-border', marked === r.id && 'on-ink bg-ink text-track')}>
          <span className="w-8 pl-1.5 font-bold tabular-nums">{i + 1}</span>
          <Link to={`/coin/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2.5">
            <CoinLogo src={r.image} />
            <span className="truncate font-semibold">{r.name}</span>
            <span className="ml-auto tabular-nums">{price(r.values[step])}</span>
            <span className="w-[68px] text-right font-bold tabular-nums">{percent(r.run[step])}</span>
          </Link>
          <SaveButton id={r.id} name={r.name} />
        </li>
      ))}
    </ol>
  )
}

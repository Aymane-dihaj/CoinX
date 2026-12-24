import type { ReactNode } from 'react'
import { DASHES } from '@/lib/runs'
import { cn } from '@/lib/utils'
import { CoinLogo } from './ui'

/** The line a coin is drawn with on the track. */
export const LineSample = ({ index, className }: { index: number; className?: string }) =>
  <svg width="100%" height="4" aria-hidden="true" className={cn('block', className)}><path d="M0 2H2000" stroke="currentColor" strokeWidth="4" strokeDasharray={DASHES[index % DASHES.length].join(' ')} /></svg>

/** Side by side starting lanes, two by two on a phone. */
export const Lanes = ({ label, children }: { label: string; children: ReactNode }) =>
  <ul aria-label={label} className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</ul>

interface LaneProps {
  index: number
  name: string
  image: string
  value?: string
  /** What pressing the lane does, read out loud and shown at its side. */
  action?: string
  marked?: boolean
  disabled?: boolean
  onClick?: () => void
  onRemove?: () => void
}

export function Lane({ index, name, image, value, action, marked = false, disabled = false, onClick, onRemove }: LaneProps) {
  return (
    <li className={cn('relative border-2 border-ink', marked && 'on-ink bg-ink text-track')}>
      <button type="button" disabled={disabled} onClick={onClick} aria-label={`${name}${value ? `, ${value}` : ''}${action ? `. ${action}` : ''}`} className={cn('block w-full p-3 text-left', !disabled && !marked && 'hover:bg-under')}>
        <span className={cn('flex items-center gap-2.5', onRemove && 'pr-9')}><CoinLogo src={image} size={24} /><span className="truncate text-lg font-extrabold">{name}</span></span>
        <LineSample index={index} className="my-3" />
        <span className="flex min-h-7 items-baseline justify-between gap-2">
          <span className="text-xl font-extrabold tabular-nums">{value}</span>
          {action && <span className="text-sm font-semibold underline underline-offset-4">{action}</span>}
        </span>
      </button>
      {onRemove && <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className="absolute right-0 top-0 grid size-11 place-items-center text-xl font-bold leading-none -outline-offset-4 hover:bg-ink hover:text-track"><span aria-hidden="true">×</span></button>}
    </li>
  )
}

export const EmptyLane = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <li className="flex">
    <button type="button" onClick={onClick} className="min-h-[112px] w-full border-2 border-dashed border-ink p-3 text-lg font-extrabold hover:bg-under">{children}</button>
  </li>
)

import { FaRegStar, FaStar } from 'react-icons/fa'
import { cn } from '@/lib/utils'
import { toggleSaved, useSaved } from '@/lib/watchlist'

export function SaveButton({ id, name, className }: { id: string; name: string; className?: string }) {
  const on = useSaved().includes(id)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from saved` : `Save ${name}`}
      onClick={(event) => { event.stopPropagation(); toggleSaved(id) }}
      className={cn('grid size-10 shrink-0 place-items-center rounded-md transition-transform active:scale-90 motion-reduce:transition-none', className)}
    >
      {on ? <FaStar size={16} /> : <FaRegStar size={16} />}
    </button>
  )
}

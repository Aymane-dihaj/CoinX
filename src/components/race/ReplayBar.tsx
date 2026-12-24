import type { ReactNode } from 'react'
import { FaPause, FaPlay } from 'react-icons/fa'
import { LAST } from '@/lib/runs'
import { Button } from './ui'
import type { useReplay } from './useReplay'

export function ReplayBar({ replay, when, children }: { replay: ReturnType<typeof useReplay>; when: (step: number) => string; children?: ReactNode }) {
  const { step, playing, reduce, play, seek } = replay
  return (
    <div className="mt-4 flex flex-wrap items-center gap-4">
      <Button onClick={play}>{playing ? <FaPause size={13} /> : <FaPlay size={13} />}{playing ? 'Pause' : reduce ? 'Next step' : 'Replay'}</Button>
      <label className="flex min-w-[200px] flex-1 items-center gap-4 text-sm font-semibold">
        <span className="sr-only">Moment on the track</span>
        <input type="range" min={0} max={LAST} value={step} aria-valuetext={when(step)} onChange={(e) => seek(Number(e.target.value))} className="h-11 w-full accent-ink" />
        <span className="hidden w-40 shrink-0 tabular-nums md:block">{step >= LAST ? 'Now' : when(step)}</span>
      </label>
      {children}
    </div>
  )
}

import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { LAST } from '@/lib/runs'
import type { TrackHandle } from './Track'

/** Runs a track from start to now. With reduced motion it moves one seventh at a time instead. */
export function useReplay(track: RefObject<TrackHandle | null>, ms = 14_000) {
  const reduce = useReducedMotion() ?? false
  const [step, setStep] = useState(LAST)
  const [playing, setPlaying] = useState(false)
  const head = useRef(LAST)

  useEffect(() => {
    if (!playing) return
    let id = 0
    let before = performance.now()
    const tick = (now: number) => {
      head.current = Math.min(LAST, head.current + (Math.min(100, now - before) / ms) * LAST)
      before = now
      track.current?.setHead(head.current)
      // Text and lists only need a few updates a second.
      setStep((shown) => { const at = Math.floor(head.current); return at === LAST || at - shown >= 4 || at < shown ? at : shown })
      if (head.current >= LAST) setPlaying(false)
      else id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, ms, track])

  const seek = (to: number) => { setPlaying(false); head.current = to; setStep(to); track.current?.setHead(to) }
  const play = () => {
    if (playing) { setPlaying(false); return }
    if (reduce) { seek(step >= LAST ? 0 : Math.min(LAST, step + 24)); return }
    if (head.current >= LAST) { head.current = 0; setStep(0) }
    setPlaying(true)
  }
  return { step, playing, reduce, seek, play }
}

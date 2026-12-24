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
  const goal = useRef(LAST)

  useEffect(() => {
    if (!playing) return
    let id = 0
    let before = performance.now()
    const tick = (now: number) => {
      const end = goal.current
      head.current = Math.min(end, head.current + (Math.min(100, now - before) / ms) * LAST)
      before = now
      track.current?.setHead(head.current)
      // Text and lists only need a few updates a second.
      setStep((shown) => { const at = Math.floor(head.current); return at === end || at - shown >= 4 || at < shown ? at : shown })
      if (head.current >= end) setPlaying(false)
      else id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, ms, track])

  const seek = (to: number) => { setPlaying(false); head.current = to; setStep(to); track.current?.setHead(to) }
  /** Runs one part of the track. With reduced motion it goes straight to the end of that part. */
  const run = (from: number, to: number) => {
    seek(reduce ? to : from)
    goal.current = to
    if (!reduce) setPlaying(true)
  }
  const play = () => {
    if (playing) { setPlaying(false); return }
    if (reduce) { seek(step >= LAST ? 0 : Math.min(LAST, step + 24)); return }
    run(head.current >= LAST ? 0 : head.current, LAST)
  }
  return { step, playing, reduce, seek, run, play }
}

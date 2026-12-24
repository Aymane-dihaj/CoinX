import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type PointerEvent, type Ref } from 'react'
import { percent } from '@/lib/format'
import { LAST, type Runner } from '@/lib/runs'
import { cn } from '@/lib/utils'

const INK = '#171200'
const FONT = '"Archivo Variable", sans-serif'
// Main lines are told apart by pattern, not colour, and each carries its logo at the front.
const DASHES = [[], [12, 7], [3, 6], [18, 6, 3, 6]]

export interface TrackHandle { setHead: (step: number) => void }

interface TrackProps {
  runners: Runner[]
  label: string
  /** Lines drawn thick. Everything else stays thin in the background. */
  main?: string[]
  /** 'bent' squeezes the ends so 1% and 70% both stay readable. Use it for a crowded field. */
  scale?: 'bent' | 'even'
  /** Text for a hovered value, for example a price. */
  valueText?: (value: number) => string
  /** Text for a moment on the track. */
  whenText?: (step: number) => string
  onPick?: (id: string) => void
  className?: string
  ref?: Ref<TrackHandle>
}

const bent = (v: number) => Math.sign(v) * Math.log1p(Math.abs(v) / 5)
const even = (v: number) => v

function ticksFor(low: number, high: number, scale: 'bent' | 'even') {
  if (scale === 'bent') return [-90, -70, -40, -20, -10, -5, 5, 10, 20, 40, 80, 160, 320, 640]
  const rough = (high - low) / 7
  const power = 10 ** Math.floor(Math.log10(rough))
  const size = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? rough
  const ticks: number[] = []
  for (let v = Math.ceil(low / size) * size; v <= high; v += size) if (Math.abs(v) > size / 2) ticks.push(v)
  return ticks
}

/** The CoinX chart. Everyone starts on the ink line; below it, the ground turns darker. */
export function Track({ runners, label, main = [], scale = 'bent', valueText, whenText, onPick, className, ref }: TrackProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const head = useRef(LAST)
  const logos = useRef(new Map<string, HTMLImageElement>())
  const drawRef = useRef<() => void>(() => {})
  const [hover, setHover] = useState<{ id: string; step: number; x: number; y: number } | null>(null)
  const bend = scale === 'bent' ? bent : even

  const range = useMemo(() => {
    let low = 0
    let high = 0
    for (const r of runners) for (const v of r.run) { if (v < low) low = v; if (v > high) high = v }
    const room = Math.max(0.2, (high - low) * 0.06)
    return { low: low - room, high: high + room }
  }, [runners])

  const frame = useCallback((el: HTMLCanvasElement) => {
    const width = el.clientWidth
    const height = el.clientHeight
    const gutter = width < 640 ? 76 : 112
    const top = bend(range.high)
    const span = top - bend(range.low) || 1
    return {
      width, height,
      x: (s: number) => 8 + (s / LAST) * (width - gutter - 8),
      y: (v: number) => 12 + ((top - bend(v)) / span) * (height - 24),
    }
  }, [bend, range])

  const thick = useMemo(() => {
    if (!hover || main.includes(hover.id)) return main
    return main.length > 1 ? [...main, hover.id] : [hover.id]
  }, [hover, main])

  const draw = useCallback(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx || !el.clientWidth) return
    const { width, height, x, y } = frame(el)
    const ratio = Math.min(2, devicePixelRatio || 1)
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)]
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const now = head.current
    const whole = Math.min(LAST, Math.floor(now))
    const zero = y(0)

    ctx.fillStyle = '#f0c400'
    ctx.fillRect(0, zero, width, height - zero)
    ctx.textBaseline = 'middle'
    ctx.font = `500 12px ${FONT}`
    for (const tick of ticksFor(range.low, range.high, scale)) {
      const ty = y(tick)
      if (ty < 18 || ty > height - 4 || tick < range.low || tick > range.high) continue
      ctx.fillStyle = 'rgba(23,18,0,.13)'
      ctx.fillRect(0, Math.round(ty), width, 1)
      ctx.fillStyle = 'rgba(23,18,0,.75)'
      ctx.fillText(`${tick > 0 ? '+' : ''}${Number(tick.toFixed(2))}%`, 8, ty - 9)
    }
    ctx.fillStyle = INK
    ctx.fillRect(0, Math.round(zero) - 1, width, 2)

    const valueAt = (r: Runner) => whole >= LAST ? r.run[LAST] : r.run[whole] + (r.run[whole + 1] - r.run[whole]) * (now - whole)
    const line = (r: Runner) => {
      ctx.beginPath()
      ctx.moveTo(x(0), y(0))
      for (let i = 1; i <= whole; i++) ctx.lineTo(x(i), y(r.run[i]))
      ctx.lineTo(x(now), y(valueAt(r)))
      ctx.stroke()
    }
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(23,18,0,.27)'
    ctx.lineWidth = 1
    for (const r of runners) if (!thick.includes(r.id)) line(r)
    ctx.strokeStyle = INK
    ctx.lineWidth = 4
    thick.forEach((id, i) => {
      const r = runners.find((one) => one.id === id)
      if (!r) return
      ctx.setLineDash(thick.length > 1 ? DASHES[i % DASHES.length] : [])
      line(r)
    })
    ctx.setLineDash([])

    // Logos at the front of each line. Where two would overlap, main lines and bigger moves keep the spot.
    const taken: number[] = []
    const front = [...runners].sort((a, b) =>
      Number(thick.includes(b.id)) - Number(thick.includes(a.id)) || Math.abs(valueAt(b)) - Math.abs(valueAt(a)))
    for (const r of front) {
      const strong = thick.includes(r.id)
      let ry = Math.min(height - 12, Math.max(12, y(valueAt(r))))
      let clash = taken.find((t) => Math.abs(t - ry) < 21)
      if (clash !== undefined && !strong) continue
      while (clash !== undefined) { ry = clash + 22; const at = ry; clash = taken.find((t) => Math.abs(t - at) < 21) }
      taken.push(ry)
      const rx = x(now) + 15
      const logo = logos.current.get(r.id)
      if (logo?.complete && logo.naturalWidth) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(rx, ry, 9, 0, 7)
        ctx.clip()
        ctx.fillStyle = '#fff'
        ctx.fill()
        ctx.drawImage(logo, rx - 9, ry - 9, 18, 18)
        ctx.restore()
      }
      ctx.fillStyle = INK
      ctx.font = `${strong ? 800 : 600} 12px ${FONT}`
      ctx.fillText(r.symbol.toUpperCase().slice(0, 7), rx + 14, ry + 1)
    }
  }, [frame, range, runners, scale, thick])

  useImperativeHandle(ref, () => ({ setHead: (step) => { head.current = step; drawRef.current() } }), [])
  useEffect(() => { drawRef.current = draw; draw() }, [draw])
  useEffect(() => {
    for (const r of runners) {
      if (logos.current.has(r.id) || !r.image) continue
      const img = new Image()
      img.onload = () => drawRef.current()
      img.src = r.image.replace('/large/', '/small/')
      logos.current.set(r.id, img)
    }
  }, [runners])
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const watch = new ResizeObserver(() => drawRef.current())
    watch.observe(el)
    document.fonts.load(`800 12px ${FONT}`).then(() => drawRef.current(), () => {})
    return () => watch.disconnect()
  }, [])

  const onMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const el = event.currentTarget
    const box = el.getBoundingClientRect()
    const px = event.clientX - box.left
    const py = event.clientY - box.top
    const { x, y } = frame(el)
    if (px > x(head.current) + 24) { setHover(null); return }
    const step = Math.max(0, Math.min(Math.floor(head.current), Math.round(((px - x(0)) / (x(LAST) - x(0))) * LAST)))
    let best: Runner | null = null
    // A single line answers anywhere on the track. In a crowd you have to be close.
    let distance = runners.length > 4 ? 36 : Infinity
    for (const r of runners) {
      const d = Math.abs(y(r.run[step]) - py)
      if (d < distance) { distance = d; best = r }
    }
    setHover(best ? { id: best.id, step, x: Math.max(8, Math.min(px + 12, box.width - 210)), y: Math.max(8, Math.min(py - 84, box.height - 70)) } : null)
  }

  const over = hover && runners.find((r) => r.id === hover.id)
  return (
    <div className="relative">
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        className={cn('block w-full touch-pan-y', onPick && 'cursor-pointer', className ?? 'h-[400px] md:h-[min(56vh,560px)]')}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        onClick={() => { if (over && onPick) onPick(over.id) }}
      />
      {over && hover && (
        <div className="pointer-events-none absolute left-0 top-0 max-w-[200px] bg-ink px-3 py-2 text-sm text-track" style={{ transform: `translate(${hover.x}px, ${hover.y}px)` }}>
          <p className="font-bold">{over.name} {percent(over.run[hover.step])}</p>
          <p className="tabular-nums">{valueText?.(over.values[hover.step])}</p>
          <p className="tabular-nums">{whenText?.(hover.step)}</p>
        </div>
      )}
    </div>
  )
}

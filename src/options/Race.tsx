import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import { FaPause, FaPlay } from 'react-icons/fa'
import { SaveButton } from '@/components/SaveButton'
import { SiteNav } from '@/components/SiteNav'
import { clock, percent, price } from '@/lib/format'
import { isPegged, useMarket, weekOf, type MarketCoin } from '@/lib/market'
import { cn } from '@/lib/utils'
import { useSaved } from '@/lib/watchlist'

const INK = '#171200'
const THEME = {
  '--background': '#FFD700', '--foreground': INK, '--border': '#b89b00', '--ring': INK, '--muted-foreground': '#4d4200',
} as CSSProperties
const LAST = 167
const PLAY_MS = 14_000

interface Runner { coin: MarketCoin; run: number[]; prices: number[] }

// Coins move by 1% or by 70%. A log-like scale keeps both readable on one track.
const bend = (v: number) => Math.sign(v) * Math.log1p(Math.abs(v) / 5)
const TICKS = [-70, -40, -20, -10, -5, 5, 10, 20, 40, 80, 160]

export default function Race() {
  const { coins, at, error } = useMarket()
  const saved = useSaved()
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const [only, setOnly] = useState<'all' | 'big' | 'saved'>('all')
  const [step, setStep] = useState(LAST)
  const [playing, setPlaying] = useState(false)
  const [hover, setHover] = useState<{ id: string; step: number; x: number; y: number } | null>(null)
  const [focus, setFocus] = useState<string | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const head = useRef(LAST)
  const logos = useRef(new Map<string, HTMLImageElement>())
  const drawRef = useRef<() => void>(() => {})

  const runners = useMemo<Runner[]>(() => coins
    .filter((c) => weekOf(c).length > LAST && (only === 'saved' ? saved.includes(c.id) : !isPegged(c)))
    .slice(0, only === 'big' ? 10 : undefined)
    .map((coin) => {
      const prices = weekOf(coin).slice(-LAST - 1)
      return { coin, prices, run: prices.map((p) => (p / prices[0] - 1) * 100) }
    }), [coins, only, saved])

  const scale = useMemo(() => {
    let low = -1
    let high = 1
    for (const r of runners) for (const v of r.run) { if (v < low) low = v; if (v > high) high = v }
    return { low: bend(low * 1.05), high: bend(high * 1.08) }
  }, [runners])

  const order = useMemo(() => [...runners].sort((a, b) => b.run[step] - a.run[step]), [runners, step])
  const leader = order[0]
  const last = order[order.length - 1]
  const marked = hover?.id ?? focus ?? leader?.coin.id

  const frame = useCallback((el: HTMLCanvasElement) => {
    const width = el.clientWidth
    const height = el.clientHeight
    const gutter = width < 640 ? 70 : 104
    const x = (s: number) => 8 + (s / LAST) * (width - gutter - 8)
    const y = (v: number) => 14 + ((scale.high - bend(v)) / (scale.high - scale.low || 1)) * (height - 28)
    return { width, height, x, y }
  }, [scale])

  const draw = useCallback(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const { width, height, x, y } = frame(el)
    const ratio = Math.min(2, devicePixelRatio || 1)
    if (el.width !== Math.round(width * ratio) || el.height !== Math.round(height * ratio)) { el.width = Math.round(width * ratio); el.height = Math.round(height * ratio) }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const now = head.current
    const whole = Math.floor(now)
    const zero = y(0)

    ctx.fillStyle = '#f0c400'
    ctx.fillRect(0, zero, width, height - zero)
    ctx.font = '500 11px "Archivo Variable", sans-serif'
    ctx.textBaseline = 'middle'
    for (const tick of TICKS) {
      const ty = y(tick)
      if (ty < 10 || ty > height - 10) continue
      ctx.fillStyle = 'rgba(23,18,0,.12)'
      ctx.fillRect(0, Math.round(ty), width, 1)
      ctx.fillStyle = 'rgba(23,18,0,.72)'
      ctx.fillText(`${tick > 0 ? '+' : ''}${tick}%`, 8, ty - 8)
    }
    ctx.fillStyle = INK
    ctx.fillRect(0, Math.round(zero), width, 1.5)

    const valueAt = (r: Runner) => whole >= LAST ? r.run[LAST] : r.run[whole] + (r.run[whole + 1] - r.run[whole]) * (now - whole)
    const line = (r: Runner) => {
      ctx.beginPath()
      ctx.moveTo(x(0), y(0))
      for (let i = 1; i <= whole; i++) ctx.lineTo(x(i), y(r.run[i]))
      ctx.lineTo(x(now), y(valueAt(r)))
      ctx.stroke()
    }
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(23,18,0,.26)'
    ctx.lineWidth = 1
    for (const r of runners) if (r.coin.id !== marked) line(r)
    const main = runners.find((r) => r.coin.id === marked)
    if (main) { ctx.strokeStyle = INK; ctx.lineWidth = 4; line(main) }

    // Logos at the front of each line. Where two would overlap, the bigger mover keeps the spot.
    const taken: number[] = []
    const front = [...runners].sort((a, b) => (b.coin.id === marked ? 1 : 0) - (a.coin.id === marked ? 1 : 0) || Math.abs(valueAt(b)) - Math.abs(valueAt(a)))
    for (const r of front) {
      const ry = Math.min(height - 12, Math.max(12, y(valueAt(r))))
      if (taken.some((t) => Math.abs(t - ry) < 21)) continue
      taken.push(ry)
      const rx = x(now) + 14
      const logo = logos.current.get(r.coin.id)
      if (logo?.complete && logo.naturalWidth) {
        ctx.save()
        ctx.beginPath(); ctx.arc(rx, ry, 9, 0, 7); ctx.clip()
        ctx.fillStyle = '#fff'; ctx.fill()
        ctx.drawImage(logo, rx - 9, ry - 9, 18, 18)
        ctx.restore()
      }
      ctx.fillStyle = INK
      ctx.font = `${r.coin.id === marked ? 800 : 600} 12px "Archivo Variable", sans-serif`
      ctx.fillText(r.coin.symbol.toUpperCase().slice(0, 7), rx + 14, ry + 1)
    }
  }, [frame, runners, marked])

  useEffect(() => { drawRef.current = draw; draw() }, [draw])
  useEffect(() => {
    for (const { coin } of runners) {
      if (logos.current.has(coin.id)) continue
      const img = new Image()
      img.onload = () => drawRef.current()
      img.src = coin.image.replace('/large/', '/small/')
      logos.current.set(coin.id, img)
    }
  }, [runners])
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const watch = new ResizeObserver(() => drawRef.current())
    watch.observe(el)
    document.fonts.ready.then(() => drawRef.current())
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    if (!playing) return
    let id = 0
    let before = performance.now()
    const tick = (now: number) => {
      head.current = Math.min(LAST, head.current + ((now - before) / PLAY_MS) * LAST)
      before = now
      drawRef.current()
      // The list below only needs a few updates a second.
      setStep((shown) => { const at = Math.floor(head.current); return at === LAST || at - shown >= 4 || at < shown ? at : shown })
      if (head.current >= LAST) setPlaying(false)
      else id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing])

  const seek = (to: number) => { setPlaying(false); head.current = to; setStep(to); requestAnimationFrame(() => drawRef.current()) }
  const play = () => {
    if (playing) { setPlaying(false); return }
    if (reduce) { seek(step >= LAST ? 0 : Math.min(LAST, step + 24)); return }
    if (head.current >= LAST) { head.current = 0; setStep(0) }
    setHover(null)
    setPlaying(true)
  }

  const onMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const el = event.currentTarget
    const box = el.getBoundingClientRect()
    const px = event.clientX - box.left
    const py = event.clientY - box.top
    const { x, y } = frame(el)
    if (px > x(head.current) + 24) { setHover(null); return }
    const s = Math.max(0, Math.min(step, Math.round(((px - x(0)) / (x(LAST) - x(0))) * LAST)))
    let best: Runner | null = null
    let distance = 36
    for (const r of runners) {
      const d = Math.abs(y(r.run[s]) - py)
      if (d < distance) { distance = d; best = r }
    }
    setHover(best ? { id: best.coin.id, step: s, x: Math.min(px, box.width - 190), y: Math.max(8, py - 84) } : null)
  }

  const hovered = hover && runners.find((r) => r.coin.id === hover.id)
  const when = (s: number) => new Date((at || Date.now()) - (LAST - s) * 3_600_000).toLocaleString([], { weekday: 'long', hour: '2-digit', minute: '2-digit' })

  return (
    <div style={THEME} className="min-h-dvh bg-background pb-28 font-archivo text-foreground">
      <SiteNav mark="#8a6a00" />
      <main className="px-4 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6 pb-5 pt-2">
          <h1 className="text-[clamp(2.5rem,8.2vw,7.5rem)] font-extrabold leading-[0.88] tracking-[-0.03em]" style={{ fontStretch: '112%' }}>
            {leader && step === 0 ? <>Everyone<br />at zero</> : leader ? <>{leader.coin.name}<br /><span className="tabular-nums">{percent(leader.run[step])}</span></> : coins.length && only === 'saved' ? 'No saved coins' : error ? 'No prices yet' : 'Lining up'}
          </h1>
          {!coins.length && error && <p role="status" className="font-medium md:text-lg">{error}. Trying again every minute.</p>}
          {leader && last && step > 0 && (
            <p className="max-w-[34ch] text-base font-medium leading-snug md:pb-2 md:text-lg">
              {step >= LAST ? 'Leads the last seven days.' : `In front on ${when(step)}.`} {order.filter((r) => r.run[step] > 0).length} of {order.length} coins are above where they started. {last.coin.name} is last at {percent(last.run[step])}.
            </p>
          )}
        </div>

        <div className="relative -mx-4 md:-mx-6">
          <canvas
            ref={canvas}
            role="img"
            aria-label={leader ? `Price change of ${order.length} coins over seven days. ${leader.coin.name} leads with ${percent(leader.run[step])}. The full standings are listed below.` : 'Price race'}
            className="block h-[400px] w-full cursor-crosshair touch-pan-y md:h-[min(56vh,560px)]"
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
            onClick={() => { if (hovered) navigate(`/coin/${hovered.coin.id}`) }}
          />
          {hovered && hover && (
            <div className="pointer-events-none absolute left-0 top-0 bg-[#171200] px-3 py-2 text-sm text-[#FFD700]" style={{ transform: `translate(${hover.x}px, ${hover.y}px)` }}>
              <p className="font-bold">{hovered.coin.name} {percent(hovered.run[hover.step])}</p>
              <p className="tabular-nums">{price(hovered.prices[hover.step])}, {when(hover.step)}</p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button type="button" onClick={play} className="flex h-12 items-center gap-3 bg-[#171200] px-5 font-bold text-[#FFD700]">
            {playing ? <FaPause size={13} /> : <FaPlay size={13} />}{playing ? 'Pause' : reduce ? 'Next day' : 'Replay the week'}
          </button>
          <label className="flex min-w-[200px] flex-1 items-center gap-4 text-sm font-semibold">
            <span className="sr-only">Moment in the week</span>
            <input type="range" min={0} max={LAST} value={step} aria-valuetext={when(step)} onChange={(e) => seek(Number(e.target.value))} className="h-10 w-full accent-[#171200]" />
            <span className="hidden w-40 shrink-0 tabular-nums md:block">{step >= LAST ? 'Now' : when(step)}</span>
          </label>
          <div role="group" aria-label="Who runs" className="flex border-2 border-[#171200] text-sm font-bold">
            {([['all', 'Everyone'], ['big', 'Ten biggest'], ['saved', 'Mine']] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={only === value} onClick={() => { setOnly(value); setFocus(null) }} className={cn('h-11 px-4', only === value && 'bg-[#171200] text-[#FFD700]')}>{label}</button>
            ))}
          </div>
        </div>

        <h2 className="mt-14 text-3xl font-extrabold tracking-tight" style={{ fontStretch: '112%' }}>Standings</h2>
        {only === 'saved' && !order.length && <p className="mt-3 max-w-[50ch] font-medium">Press the star next to a coin in Everyone, and it runs here.</p>}
        <ol className="mt-4 gap-x-10 md:columns-2 xl:columns-3">
          {order.map(({ coin, run, prices }, i) => (
            <li key={coin.id} onPointerEnter={() => setFocus(coin.id)} onPointerLeave={() => setFocus(null)} className={cn('flex break-inside-avoid items-center gap-3 border-t border-[#171200]/25 text-[15px]', marked === coin.id && 'bg-[#171200] text-[#FFD700]')}>
              <span className="w-7 pl-1.5 font-bold tabular-nums">{i + 1}</span>
              <Link to={`/coin/${coin.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2.5">
                <img src={coin.image.replace('/large/', '/small/')} alt="" width={22} height={22} loading="lazy" className="rounded-full bg-white" />
                <span className="truncate font-semibold">{coin.name}</span>
                <span className="ml-auto tabular-nums opacity-80">{price(prices[step])}</span>
                <span className="w-[68px] text-right font-bold tabular-nums">{percent(run[step])}</span>
              </Link>
              <SaveButton id={coin.id} name={coin.name} />
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm font-medium text-muted-foreground">{at > 0 && `CoinGecko, ${clock(at)}. `}Top 100 coins without stablecoins. The scale is squeezed at the ends so small moves stay visible. {error}</p>
      </main>
    </div>
  )
}

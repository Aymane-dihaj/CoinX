import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { SplitFlap } from '@/components/motion/split-flap'
import { SaveButton } from '@/components/SaveButton'
import { SiteNav } from '@/components/SiteNav'
import { clock, money, percent, plainPrice } from '@/lib/format'
import { changeOf, isPegged, useMarket, useMood, totalOf, weekOf, type MarketCoin } from '@/lib/market'
import { cn } from '@/lib/utils'
import { useSaved } from '@/lib/watchlist'

const THEME = { '--background': '#101113', '--foreground': '#f4f3ee', '--muted-foreground': '#a9abaf', '--border': '#2b2d31' } as CSSProperties
const HALLS = [['all', 'All coins'], ['up', 'Climbing'], ['down', 'Falling'], ['saved', 'Saved']] as const
const ROWS = 9
const LETTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,+-%$'

/** Every remark is worked out from the week of prices. */
function remark(coin: MarketCoin) {
  const week = weekOf(coin)
  const now = coin.current_price
  if (isPegged(coin)) return 'STEADY'
  if (now >= Math.max(...week) * 0.995) return 'WEEK HIGH'
  if (now <= Math.min(...week) * 1.005) return 'WEEK LOW'
  const hour = changeOf(coin, '1h')
  if (hour > 0.5) return 'RISING'
  if (hour < -0.5) return 'DIPPING'
  return 'ON COURSE'
}
const boardText = (text: string) => text.normalize('NFD').replace(/[^\x20-\x7e]/g, '').toUpperCase()

/** Never cut a price short: drop the cents, or write tiny prices as 3.21E-6. */
function fitPrice(n: number, length: number) {
  const full = plainPrice(n)
  if (full.length <= length) return full
  return n >= 1 ? Math.round(n).toLocaleString('en-US') : n.toExponential(2)
}

function useWide() {
  const query = '(min-width: 1024px)'
  const [wide, setWide] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const media = matchMedia(query)
    const on = () => setWide(media.matches)
    media.addEventListener('change', on)
    return () => media.removeEventListener('change', on)
  }, [])
  return wide
}

function Clock() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 5_000); return () => clearInterval(id) }, [])
  return <time className="font-sign text-5xl font-semibold tabular-nums leading-none md:text-7xl">{clock(now)}</time>
}

export default function Departures() {
  const { coins, at, error } = useMarket()
  const total = useMemo(() => totalOf(coins), [coins])
  const mood = useMood()
  const saved = useSaved()
  const navigate = useNavigate()
  const wide = useWide()
  const [hall, setHall] = useState<(typeof HALLS)[number][0]>('all')
  const [page, setPage] = useState(0)

  const list = useMemo(() => {
    const moving = coins.filter((c) => !isPegged(c))
    if (hall === 'up') return moving.filter((c) => changeOf(c, '24h') > 0).sort((a, b) => changeOf(b, '24h') - changeOf(a, '24h'))
    if (hall === 'down') return moving.filter((c) => changeOf(c, '24h') < 0).sort((a, b) => changeOf(a, '24h') - changeOf(b, '24h'))
    if (hall === 'saved') return coins.filter((c) => saved.includes(c.id))
    return coins
  }, [coins, hall, saved])
  const pages = Math.max(1, Math.ceil(list.length / ROWS))
  const current = Math.min(page, pages - 1)
  const rows = Array.from({ length: ROWS }, (_, i) => list[current * ROWS + i] as MarketCoin | undefined)

  const tile = 'mx-px h-[1.5em] w-[0.86em] rounded-[2px] bg-[#1d1f22] font-sign font-semibold'
  const flap = (value: string, length: number, row: number, extra?: string, align: 'left' | 'right' = 'left') => (
    <SplitFlap value={boardText(value).slice(0, length)} initialValue="" length={length} align={align} characters={LETTERS} maxFlips={2} flipDuration={0.1} stagger={0.02} delay={row * 0.09} tileClassName={cn(tile, extra)} />
  )

  return (
    <div style={THEME} className="flex min-h-dvh flex-col bg-background pb-28 font-barlow text-foreground">
      <SiteNav />
      <div className="bg-[#FFD700] text-[#141000]">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-4 md:px-6">
          <h1 className="font-sign text-5xl font-semibold leading-none md:text-7xl">Market board</h1>
          <Clock />
        </div>
        <div role="group" aria-label="Which coins" className="flex overflow-x-auto px-2 font-sign text-xl font-semibold md:px-4 md:text-2xl">
          {HALLS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={hall === value} onClick={() => { setHall(value); setPage(0) }} className={cn('h-12 shrink-0 px-3 md:px-5', hall === value && 'bg-background text-[#FFD700]')}>{label}</button>
          ))}
        </div>
      </div>

      <main className="flex-1 overflow-hidden px-2 py-4 md:px-6 md:py-6">
        <table className="w-full border-separate border-spacing-y-1.5 text-[17px] sm:text-[22px] lg:text-[26px] 2xl:text-[31px]">
          <thead className="font-sign text-base text-[#FFD700] md:text-lg">
            <tr className="text-left">
              <th scope="col" className="font-medium">Coin</th>
              {wide && <th scope="col" className="font-medium">Name</th>}
              <th scope="col" className="font-medium">US dollars</th>
              <th scope="col" className="font-medium">Today</th>
              {wide && <th scope="col" className="font-medium">Right now</th>}
              <th scope="col"><span className="sr-only">Save</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((coin, i) => {
              const day = coin ? changeOf(coin, '24h') : 0
              return (
                <tr key={i} onClick={() => coin && navigate(`/coin/${coin.id}`)} className={cn('group', coin && 'cursor-pointer')}>
                  <th scope="row" className="text-left font-normal">
                    <a href={coin ? `/coin/${coin.id}` : undefined} aria-label={coin?.name} onClick={(e) => { e.preventDefault() }} className="flex items-center gap-2 md:gap-3">
                      {coin ? <img src={coin.image.replace('/large/', '/small/')} alt="" className="size-[1.1em] rounded-full" /> : <span className="size-[1.1em]" />}
                      {flap(coin?.symbol ?? '', 5, i, 'text-[#FFD700]')}
                    </a>
                  </th>
                  {wide && <td>{flap(coin?.name ?? '', 14, i)}</td>}
                  <td>{flap(coin ? fitPrice(coin.current_price, wide ? 9 : 7) : '', wide ? 9 : 7, i, undefined, 'right')}</td>
                  <td>{flap(coin ? percent(day) : '', 6, i, day >= 0 ? 'text-[#7fe0b0]' : 'text-[#ff9a8d]', 'right')}</td>
                  {wide && <td>{flap(coin ? remark(coin) : '', 9, i)}</td>}
                  <td className="w-10">{coin && <SaveButton id={coin.id} name={coin.name} className="text-[#FFD700]" />}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!coins.length && <p role="status" className="mt-4 text-muted-foreground">{error ? `${error}. Trying again every minute.` : 'Waiting for prices'}</p>}
        {hall === 'saved' && !list.length && coins.length > 0 && <p className="mt-4 text-lg text-muted-foreground">Nothing saved yet. Press a star on the board.</p>}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 font-sign text-xl font-medium">
          <div className="flex items-center gap-2">
            <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)} className="h-11 bg-[#FFD700] px-5 font-semibold text-[#141000] disabled:opacity-30">Back</button>
            <button type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="h-11 bg-[#FFD700] px-5 font-semibold text-[#141000] disabled:opacity-30">Next</button>
            <span className="ml-2 text-muted-foreground">Board {current + 1} of {pages}</span>
          </div>
          <p className="text-muted-foreground">
            {total && <>Top {coins.length} coins together: {money(total.value)}, {percent(total.change)} today. </>}
            {mood && <>Mood {mood.value}, {mood.label.toLowerCase()}. </>}
            {at > 0 && <>CoinGecko {clock(at)}.</>}
          </p>
        </div>
      </main>
    </div>
  )
}

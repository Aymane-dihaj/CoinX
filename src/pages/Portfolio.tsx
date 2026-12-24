import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { openSearch } from '@/components/CoinSearch'
import { NumberTicker } from '@/components/motion/number-ticker'
import { Page } from '@/components/Page'
import { ReplayBar } from '@/components/race/ReplayBar'
import { Track, type TrackHandle } from '@/components/race/Track'
import { Button, CoinLogo, Facts, Field, Lead, SubHead } from '@/components/race/ui'
import { useReplay } from '@/components/race/useReplay'
import { dollars, percent, price, quantity, signedMoney } from '@/lib/format'
import { addBuy, holdingsOf, removeBuy, useBuys, type Holding } from '@/lib/holdings'
import { useCoins } from '@/lib/market'
import { LAST, momentText, weekRunner, type Runner } from '@/lib/runs'

const YOU = 'your-portfolio'

/** What today's amounts were worth through the week, next to each coin on its own. */
function runnersOf(holdings: Holding[]): Runner[] {
  const lines = holdings.map((h) => ({ amount: h.amount, runner: weekRunner(h.coin) })).filter((l): l is { amount: number; runner: Runner } => l.runner !== null)
  if (!lines.length || lines.length < holdings.length) return lines.map((l) => l.runner)
  const values = lines[0].runner.values.map((_, i) => lines.reduce((sum, l) => sum + l.amount * l.runner.values[i], 0))
  const you: Runner = { id: YOU, name: 'You', symbol: 'You', image: '', values, run: values.map((v) => (v / values[0] - 1) * 100) }
  return lines.length > 1 ? [you, ...lines.map((l) => l.runner)] : [you]
}

function BuyForm({ first }: { first: boolean }) {
  const [params, setParams] = useSearchParams()
  const chosen = params.get('coin') ?? 'bitcoin'
  const { byId, error } = useCoins([chosen])
  const coin = byId.get(chosen)
  const [amount, setAmount] = useState('')
  const [paid, setPaid] = useState('')
  const valid = coin && Number(amount) > 0 && paid !== '' && Number(paid) >= 0

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!coin || !valid) return
    addBuy({ coinId: coin.id, name: coin.name, symbol: coin.symbol, image: coin.image, amount: Number(amount), paid: Number(paid) })
    setAmount('')
    setPaid('')
  }

  return (
    <form onSubmit={submit} className="grid items-start gap-5 border-y-2 border-ink py-6 md:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_auto]">
      <div className="text-sm font-semibold">
        <span id="buy-coin">Coin</span>
        <button type="button" aria-describedby="buy-coin" onClick={() => openSearch((c) => setParams({ coin: c.id }, { replace: true }))} className="mt-1.5 flex h-12 w-full items-center gap-3 border-2 border-ink px-3 text-left text-lg font-bold hover:bg-under">
          {coin ? <><CoinLogo src={coin.image} />{coin.name}<span className="ml-auto font-medium tabular-nums">{price(coin.current_price)}</span></> : error ?? 'Loading'}
        </button>
      </div>
      <Field label={`How much${coin ? ` ${coin.symbol.toUpperCase()}` : ''}`} type="number" inputMode="decimal" step="any" min="0" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.5" hint={valid ? `Cost ${dollars(Number(amount) * Number(paid))}` : undefined} />
      <div>
        <Field label="Price you paid for one, in dollars" type="number" inputMode="decimal" step="any" min="0" required value={paid} onChange={(e) => setPaid(e.target.value)} placeholder={coin ? String(coin.current_price) : ''} />
        {coin && <button type="button" onClick={() => setPaid(String(coin.current_price))} className="mt-1 h-8 text-sm font-semibold underline underline-offset-4">Use today's price</button>}
      </div>
      <Button type="submit" disabled={!valid} className="xl:mt-[26px]">{first ? 'Start tracking' : 'Add buy'}</Button>
    </form>
  )
}

export default function Portfolio() {
  const buys = useBuys()
  const navigate = useNavigate()
  const { byId, at, error } = useCoins(buys.map((b) => b.coinId))
  const sum = useMemo(() => holdingsOf(buys, byId), [buys, byId])
  const runners = useMemo(() => runnersOf(sum.holdings), [sum.holdings])
  const main = useMemo(() => (runners.length ? [runners[0].id] : []), [runners])
  const track = useRef<TrackHandle>(null)
  const replay = useReplay(track, 8_000)
  const to = at || Date.now()
  const when = (s: number) => momentText(to - LAST * 3_600_000, to, s)
  const you = runners.find((r) => r.id === YOU)
  const missing = new Set(buys.filter((b) => !byId.has(b.coinId)).map((b) => b.name))
  const ready = sum.holdings.length > 0

  return (
    <Page title="Portfolio">
      <Lead title={!buys.length ? <>What do<br />you hold?</> : ready ? <><NumberTicker value={sum.gain} format={() => signedMoney(sum.gain)} startOnView={false} /><br />{sum.gainPercent === null ? 'for free' : percent(sum.gainPercent)}</> : error ? 'No prices yet' : 'Adding up'}>
        {!buys.length ? <p>Add what you bought and what you paid. CoinX works out what you have made or lost. It stays in this browser and is never sent anywhere.</p>
          : ready && <p>You paid {dollars(sum.cost)}. It is worth {dollars(sum.value)} now{you ? `, ${percent(you.run[LAST])} this week` : ''}.</p>}
      </Lead>

      {runners.length > 0 && (
        <>
          <div className="-mx-4 md:-mx-6">
            <Track ref={track} runners={runners} main={main} scale={runners.length > 5 ? 'bent' : 'even'} className="h-[340px] md:h-[min(46vh,460px)]" label={`Your coins over the last seven days${you ? `. Together ${percent(you.run[LAST])}` : ''}.`} valueText={price} whenText={when} onPick={(id) => { if (id !== YOU) navigate(`/coin/${id}`) }} />
          </div>
          <ReplayBar replay={replay} when={when} />
        </>
      )}

      {ready && (
        <>
          <SubHead>What you hold</SubHead>
          <ul className="mt-5">
            {sum.holdings.map((h) => (
              <li key={h.coin.id} className="border-t border-border">
                <Link to={`/coin/${h.coin.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 py-3 tabular-nums hover:bg-under md:grid-cols-[auto_1.2fr_1fr_1fr_1fr]">
                  <CoinLogo src={h.coin.image} size={34} />
                  <span className="min-w-0"><span className="block truncate text-lg font-bold">{h.coin.name}</span><span className="block text-sm font-medium text-ink-soft">{quantity(h.amount)} {h.coin.symbol.toUpperCase()}</span></span>
                  <span className="hidden md:block"><span className="block text-sm font-medium text-ink-soft">Average paid</span><span className="font-bold">{price(h.cost / h.amount)}</span></span>
                  <span className="hidden md:block"><span className="block text-sm font-medium text-ink-soft">Worth now</span><span className="font-bold">{dollars(h.value)}, {((h.value / sum.value) * 100).toFixed(0)}% of all</span></span>
                  <span className="text-right"><span className="block text-xl font-extrabold">{signedMoney(h.gain)}</span><span className="block text-sm font-semibold">{h.gainPercent === null ? 'cost nothing' : percent(h.gainPercent)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-10"><Facts items={[
            ['Worth now', dollars(sum.value)],
            ['You paid', dollars(sum.cost)],
            ['Best', bestOf(sum.holdings)],
            ['Coins', String(sum.holdings.length)],
          ]} /></div>
        </>
      )}
      {missing.size > 0 && byId.size > 0 && <p role="status" className="mt-5 font-medium">No price for {[...missing].join(', ')} right now, so the totals leave it out.</p>}

      <SubHead className={buys.length ? '' : 'sr-only'}>Add a buy</SubHead>
      <div className={buys.length ? 'mt-5' : ''}><BuyForm first={!buys.length} /></div>

      {buys.length > 0 && (
        <>
          <SubHead>Your buys</SubHead>
          <ul className="mt-5 max-w-3xl">
            {buys.map((b) => (
              <li key={b.key} className="flex items-center gap-4 border-t border-border py-1.5 font-semibold tabular-nums">
                <CoinLogo src={b.image} />
                <span className="flex-1">{quantity(b.amount)} {b.symbol.toUpperCase()} at {price(b.paid)}</span>
                <button type="button" aria-label={`Delete ${quantity(b.amount)} ${b.name}`} onClick={() => removeBuy(b.key)} className="h-11 text-sm underline underline-offset-4">Delete</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {ready && <p className="mt-6 text-sm font-medium text-ink-soft">The track shows today's amounts through the last week. Everything here is stored in this browser only, so clearing site data deletes it.</p>}
    </Page>
  )
}

function bestOf(holdings: Holding[]) {
  const best = holdings.filter((h) => h.gainPercent !== null).sort((a, b) => b.gainPercent! - a.gainPercent!)[0]
  return best ? `${best.coin.name} ${percent(best.gainPercent!)}` : 'None yet'
}

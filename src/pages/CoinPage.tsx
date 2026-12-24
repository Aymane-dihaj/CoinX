import { useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { openSearch } from '@/components/CoinSearch'
import { SaveButton } from '@/components/SaveButton'
import { Page } from '@/components/Page'
import { ReplayBar } from '@/components/race/ReplayBar'
import { Track, type TrackHandle } from '@/components/race/Track'
import { Button, ButtonLink, CoinLogo, Facts, Lead, Segmented, SubHead } from '@/components/race/ui'
import { useReplay } from '@/components/race/useReplay'
import { dollars, money, percent, price, signedMoney } from '@/lib/format'
import { holdingsOf, useBuys } from '@/lib/holdings'
import { useCoins, useGecko } from '@/lib/market'
import { LAST, momentText, useHistory, type Measure } from '@/lib/runs'

const RANGES = [[1, 'Day'], [7, 'Week'], [30, 'Month'], [365, 'Year']] as const
const MEASURES = [['prices', 'Price'], ['market_caps', 'Market cap'], ['total_volumes', 'Volume']] as const
const SPOKEN: Record<number, string> = { 1: 'the last day', 7: 'the last week', 30: 'the last month', 365: 'the last year' }

interface About { description: { en: string }; links: { homepage: string[] }; categories: string[] }

/** CoinGecko descriptions contain HTML. Only the words are kept. */
const wordsOf = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? ''

export default function CoinPage() {
  const { id = '' } = useParams()
  return <Coin key={id} id={id} />
}

function Coin({ id }: { id: string }) {
  const { byId, error, data, unknown } = useCoins([id])
  const coin = byId.get(id)
  const { data: about } = useGecko<About>(`/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`)
  const [days, setDays] = useState<number>(7)
  const [measure, setMeasure] = useState<Measure>('prices')
  const [whole, setWhole] = useState(false)
  const track = useRef<TrackHandle>(null)
  const replay = useReplay(track, 8_000)
  const { step } = replay
  const named = useMemo(() => (coin ? [coin] : []), [coin])
  const { runners, from, to, error: historyError, retry } = useHistory(named, days, measure)
  const main = useMemo(() => [id], [id])
  const mine = holdingsOf(useBuys().filter((b) => b.coinId === id), byId).holdings[0]
  const runner = runners[0]
  const read = measure === 'prices' ? price : money
  const when = (s: number) => momentText(from, to, s)
  const text = useMemo(() => wordsOf(about?.description?.en ?? ''), [about])
  const short = text.length > 420 ? `${text.slice(0, text.lastIndexOf(' ', 420))}...` : text
  const site = about?.links?.homepage?.find((u) => u.startsWith('https://'))
  const reset = () => replay.seek(LAST)

  if (unknown.includes(id)) {
    return (
      <Page title="Coin not found">
        <Lead title={<>No coin<br />here</>}><p>CoinGecko has no price for "{id}". Check the address, or find the coin by name.</p></Lead>
        <Button onClick={() => openSearch()}>Find a coin</Button>
      </Page>
    )
  }

  if (!coin) {
    return (
      <Page title="Coin">
        <Lead title={error ? 'No price yet' : data ? 'Looking it up' : 'Lining up'}>
          {error && <p role="status">{error}. Trying again every minute.</p>}
        </Lead>
      </Page>
    )
  }

  return (
    <Page title={coin.name}>
      <Lead title={<>{coin.name}<br /><span className="tabular-nums">{step >= LAST || !runner ? price(coin.current_price) : read(runner.values[step])}</span></>}>
        <div className="flex items-center gap-3"><CoinLogo src={coin.image} size={44} /><span className="text-xl font-extrabold uppercase">{coin.symbol}</span><SaveButton id={coin.id} name={coin.name} className="size-11 border-2 border-ink" /></div>
        {runner && <p className="mt-4">{MEASURES.find(([m]) => m === measure)![1]} {percent(runner.run[step])} {step >= LAST ? `over ${SPOKEN[days]}` : `on ${when(step)}`}. Lowest {read(Math.min(...runner.values))}, highest {read(Math.max(...runner.values))}.</p>}
      </Lead>

      <div className="relative -mx-4 md:-mx-6">
        <Track ref={track} runners={runners} main={main} scale="even" label={runner ? `${coin.name}, ${percent(runner.run[LAST])} over ${SPOKEN[days]}` : `${coin.name} chart`} valueText={read} whenText={when} />
        {!runner && (
          <div role="status" className="absolute inset-0 grid place-items-center px-4 text-center text-lg font-semibold">
            {historyError ? <div><p>{historyError}. Wait a minute, then try again.</p><Button className="mt-4" onClick={retry}>Try again</Button></div> : <p>Drawing the track</p>}
          </div>
        )}
      </div>
      <ReplayBar replay={replay} when={when}>
        <Segmented label="Over the last" options={RANGES} value={days} onChange={(d) => { reset(); setDays(d) }} />
        <Segmented label="Show" options={MEASURES} value={measure} onChange={(m) => { reset(); setMeasure(m) }} />
      </ReplayBar>

      <div className="mt-12"><Facts items={[
        ['Market cap', money(coin.market_cap)],
        ['Rank', String(coin.market_cap_rank ?? 'None')],
        ['Traded today', money(coin.total_volume)],
        ['Today, low to high', coin.low_24h != null && coin.high_24h != null ? `${price(coin.low_24h)} to ${price(coin.high_24h)}` : 'Not available'],
        ['Record price', price(coin.ath)],
        ['From the record', percent(coin.ath_change_percentage)],
        ...(mine ? [['You hold', dollars(mine.value)], ['You made', signedMoney(mine.gain)]] as const : []),
      ]} /></div>

      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink to={`/portfolio?coin=${id}`}>{mine ? 'Add another buy' : 'Add to portfolio'}</ButtonLink>
        <ButtonLink look="line" to={`/alerts?coin=${id}`}>Set a price alert</ButtonLink>
        <ButtonLink look="line" to={`/compare?coins=${id},${id === 'bitcoin' ? 'ethereum' : 'bitcoin'}`}>Race it against {id === 'bitcoin' ? 'Ethereum' : 'Bitcoin'}</ButtonLink>
      </div>

      {text && (
        <section>
          <SubHead>About {coin.name}</SubHead>
          <p className="mt-5 max-w-[68ch] whitespace-pre-line text-lg leading-relaxed">{whole ? text : short}</p>
          <p className="mt-3 flex gap-6 font-bold">
            {short !== text && <button type="button" onClick={() => setWhole(!whole)} className="h-11 underline underline-offset-4">{whole ? 'Show less' : 'Read all of it'}</button>}
            {site && <a href={site} target="_blank" rel="noreferrer" className="flex h-11 items-center underline underline-offset-4">Official site</a>}
          </p>
        </section>
      )}
    </Page>
  )
}

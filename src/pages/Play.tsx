import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Page } from '@/components/Page'
import { Lane, Lanes } from '@/components/race/Lane'
import { Track, type TrackHandle } from '@/components/race/Track'
import { Button, ButtonLink, Facts, Lead, SubHead } from '@/components/race/ui'
import { useReplay } from '@/components/race/useReplay'
import { percent, price } from '@/lib/format'
import { isPegged, useMarket } from '@/lib/market'
import { addResult, clearResults, scoreOf, useResults } from '@/lib/picks'
import { front, LAST, momentText, weekRunner, type Runner } from '@/lib/runs'

const HALF = Math.floor(LAST / 2)
const FIELD = 4

/** Four coins from this week, far enough apart at the finish that the winner is clear. */
function draw(all: Runner[]): Runner[] {
  const mixed = all.map((r) => ({ r, at: Math.random() })).sort((a, b) => a.at - b.at).map((x) => x.r)
  const four: Runner[] = []
  for (const r of mixed) {
    if (four.every((other) => Math.abs(other.run[LAST] - r.run[LAST]) > 1)) four.push(r)
    if (four.length === FIELD) break
  }
  return four
}

interface Heat { runners: Runner[]; to: number }

export default function Play() {
  const { coins, at, error } = useMarket()
  const results = useResults()
  const score = scoreOf(results)
  const [heat, setHeat] = useState<Heat | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [started, setStarted] = useState(false)
  const track = useRef<TrackHandle>(null)
  const replay = useReplay(track, 9_000)
  const { playing, run } = replay
  const step = started ? replay.step : 0
  const all = useMemo(() => coins.filter((c) => !isPegged(c)).map(weekRunner).filter((r): r is Runner => r !== null), [coins])

  // Four coins wait on the line as soon as prices are in.
  if (!heat && all.length >= FIELD) {
    const runners = draw(all)
    if (runners.length === FIELD) setHeat({ runners, to: at })
  }
  const start = () => {
    if (picked) {
      const runners = draw(all)
      if (runners.length < FIELD) return
      setHeat({ runners, to: at })
      setPicked(null)
    }
    setStarted(true)
    run(0, HALF)
  }
  const choose = (id: string) => {
    if (!heat || !asking) return
    setPicked(id)
    // Counted at once, so leaving before the finish does not hide a wrong pick.
    addResult(front(heat.runners, LAST)?.id === id)
    run(HALF, LAST)
  }

  // Until the pick is made, the track only knows the first half. Its scale would give away the rest.
  const shown = useMemo(() => {
    if (!heat || picked) return heat?.runners ?? []
    return heat.runners.map((r) => ({ ...r, run: r.run.map((v, i) => (i > HALF ? r.run[HALF] : v)), values: r.values.map((v, i) => (i > HALF ? r.values[HALF] : v)) }))
  }, [heat, picked])
  const main = useMemo(() => shown.map((r) => r.id), [shown])
  // The track draws the finish unless told otherwise, so hold it on the line until the start.
  useLayoutEffect(() => { if (!started) track.current?.setHead(0) }, [heat, started])

  const over = !!heat && !!picked && step >= LAST
  const winner = over ? front(heat.runners, LAST) : null
  const won = winner?.id === picked
  const asking = started && !picked && !playing
  const when = (s: number) => (heat ? momentText(heat.to - LAST * 3_600_000, heat.to, s) : '')
  const mine = heat?.runners.find((r) => r.id === picked)

  const title = !started ?<>Pick the<br />winner</> : winner ? won ? <>You called<br />it</> : <>{winner.name}<br />took it</> : asking ? <>Who<br />wins?</> : picked ? <>Go,<br />{mine?.name}</> : <>They<br />are off</>

  return (
    <Page title="Play">
      <Lead title={title}>
        <div aria-live="polite">
          {!started && <p>Four coins run a real race from the last seven days. It stops halfway. You say who wins, then watch what really happened.</p>}
          {started && !picked && <p>{asking ? `This is ${when(HALF)}, halfway. Pick the coin that finished in front.` : 'Watch the first half of the week.'}</p>}
          {picked && !over && <p>The second half, as it happened.</p>}
          {winner && <p>{winner.name} finished the week at {percent(winner.run[LAST])}. {won ? score.streak > 1 ? `That is ${score.streak} right in a row.` : 'A blind guess is right one time in four.' : `${mine?.name} ended at ${percent(mine?.run[LAST] ?? 0)}.`}</p>}
        </div>
        {(!started || over) && (
          <div className="mt-5 flex flex-wrap gap-3">
            <Button disabled={!heat} onClick={start}>{over ?'Next race' : 'Start the race'}</Button>
            {over && <ButtonLink look="line" to={`/compare?coins=${main.join()}`}>Look closer</ButtonLink>}
          </div>
        )}
        {!all.length && error && <p role="status" className="mt-3 font-bold">{error}. Trying again every minute.</p>}
      </Lead>

      {heat && (
        <>
          <Lanes label="Who finishes in front?">
            {heat.runners.map((r, i) => (
              <Lane key={r.id} index={i} name={r.name} image={r.image} value={percent(r.run[step])} marked={picked === r.id} disabled={!asking} onClick={() => choose(r.id)}
                action={asking ? 'Pick' : winner?.id === r.id ? 'Winner' : picked === r.id ? 'Your pick' : undefined} />
            ))}
          </Lanes>
          <div className="-mx-4 mt-4 md:-mx-6">
            <Track ref={track} runners={shown} main={main} scale="even" className="h-[340px] md:h-[min(46vh,480px)]" label={`Four coins over seven days${over ? `, won by ${winner?.name}` : ', the winner is hidden until you pick'}`} valueText={price} whenText={when} />
          </div>
        </>
      )}

      {score.played > 0 && (
        <section>
          <SubHead>Your record</SubHead>
          <div className="mt-5"><Facts items={[
            ['In a row now', String(score.streak)],
            ['Best run', String(score.best)],
            ['Right', `${score.won} of ${score.played}`],
            ['A blind guess gets', '25%'],
          ]} /></div>
          <button type="button" onClick={clearResults} className="mt-3 h-11 text-sm font-semibold underline underline-offset-4">Start over from zero</button>
        </section>
      )}
      <p className="mt-6 max-w-[70ch] text-sm font-medium text-ink-soft">Just for fun. No money and no prizes, and your record stays in this browser. Winning here says nothing about next week. Want to see everyone? <Link to="/dashboard" className="underline underline-offset-4">Open the dashboard</Link>, it gives the answers away.</p>
    </Page>
  )
}

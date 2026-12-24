import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { openSearch } from '@/components/CoinSearch'
import { Page } from '@/components/Page'
import { Button, CoinLogo, Field, Lead, SubHead } from '@/components/race/ui'
import { addAlert, removeAlert, useAlerts, type PriceAlert } from '@/lib/alerts'
import { percent, price } from '@/lib/format'
import { useCoins, type MarketCoin } from '@/lib/market'

const readPermission = () => ('Notification' in window ? Notification.permission : 'unsupported')

function Row({ alert, coin }: { alert: PriceAlert; coin?: MarketCoin }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border py-3">
      <CoinLogo src={alert.image} size={28} />
      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold">{alert.name} {alert.way === 'up' ? 'rises to' : 'falls to'} <span className="tabular-nums">{price(alert.target)}</span></p>
        <p className="text-sm font-medium tabular-nums text-ink-soft">
          {alert.hitAt ? `Happened ${new Date(alert.hitAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} at ${price(alert.hitPrice ?? alert.target)}`
            : coin ? `Now ${price(coin.current_price)}, ${percent((alert.target / coin.current_price - 1) * 100)} to go` : 'Waiting for the price'}
        </p>
      </div>
      <button type="button" aria-label={`Delete the ${alert.name} alert at ${price(alert.target)}`} onClick={() => removeAlert(alert.key)} className="h-11 text-sm font-semibold underline underline-offset-4">Delete</button>
    </li>
  )
}

export default function Alerts() {
  const alerts = useAlerts()
  const [params, setParams] = useSearchParams()
  const chosen = params.get('coin') ?? 'bitcoin'
  const { byId, error } = useCoins([chosen, ...alerts.map((a) => a.coinId)])
  const coin = byId.get(chosen)
  const [target, setTarget] = useState('')
  const [permission, setPermission] = useState(readPermission)
  const waiting = alerts.filter((a) => !a.hitAt)
  const done = alerts.filter((a) => a.hitAt)
  const value = Number(target)
  const valid = coin && value > 0 && value !== coin.current_price
  const way = coin && value < coin.current_price ? 'down' : 'up'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!coin || !valid) return
    addAlert({ coinId: coin.id, name: coin.name, symbol: coin.symbol, image: coin.image, way, target: value })
    setTarget('')
  }

  return (
    <Page title="Price alerts">
      <Lead title={waiting.length ? <>{waiting.length} {waiting.length === 1 ? 'alert' : 'alerts'}<br />waiting</> : <>Tell me<br />when</>}>
        <p>CoinX checks prices every minute while it is open in a tab. Close every tab and the alerts wait until you come back.</p>
      </Lead>
      <form onSubmit={submit} className="grid items-start gap-5 border-y-2 border-ink py-6 md:grid-cols-[1fr_1fr_auto]">
        <div className="text-sm font-semibold">
          <span id="alert-coin">Coin</span>
          <button type="button" aria-describedby="alert-coin" onClick={() => openSearch((c) => { setParams({ coin: c.id }, { replace: true }); setTarget('') })} className="mt-1.5 flex h-12 w-full items-center gap-3 border-2 border-ink px-3 text-left text-lg font-bold hover:bg-under">
            {coin ? <><CoinLogo src={coin.image} />{coin.name}<span className="ml-auto font-medium tabular-nums">{price(coin.current_price)}</span></> : error ?? 'Loading'}
          </button>
        </div>
        <Field
          label="Tell me at this price, in dollars"
          type="number" inputMode="decimal" step="any" min="0" required value={target} onChange={(e) => setTarget(e.target.value)}
          placeholder={coin ? String(Number((coin.current_price * 1.05).toPrecision(3))) : ''}
          hint={valid ? `When ${coin.name} ${way === 'up' ? 'rises' : 'falls'} ${Math.abs((value / coin.current_price - 1) * 100).toFixed(1)}% from here` : undefined}
        />
        <Button type="submit" disabled={!valid} className="md:mt-[26px]">Set alert</Button>
      </form>
      {permission === 'default' && (
        <p className="mt-5 flex flex-wrap items-center gap-4 font-medium">
          Want a system notification too, for when you are in another tab?
          <Button look="line" onClick={() => { Notification.requestPermission().then(setPermission) }}>Allow notifications</Button>
        </p>
      )}
      {permission === 'denied' && <p className="mt-5 font-medium">Notifications are blocked for this site in your browser, so alerts only show on the page.</p>}
      {waiting.length > 0 && <><SubHead>Waiting</SubHead><ul className="mt-5">{waiting.map((a) => <Row key={a.key} alert={a} coin={byId.get(a.coinId)} />)}</ul></>}
      {done.length > 0 && <><SubHead>Happened</SubHead><ul className="mt-5">{done.map((a) => <Row key={a.key} alert={a} />)}</ul></>}
    </Page>
  )
}

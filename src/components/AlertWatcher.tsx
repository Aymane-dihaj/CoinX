import { useEffect } from 'react'
import toast from 'react-hot-toast'
import { isHit, markHit, useAlerts } from '@/lib/alerts'
import { price } from '@/lib/format'
import { useCoins } from '@/lib/market'

/** Checks waiting alerts every time prices refresh, on every page, while CoinX is open. */
export function AlertWatcher() {
  const waiting = useAlerts().filter((a) => !a.hitAt)
  const { byId } = useCoins(waiting.map((a) => a.coinId))
  useEffect(() => {
    for (const alert of waiting) {
      const now = byId.get(alert.coinId)?.current_price
      if (now == null || !isHit(alert, now)) continue
      markHit(alert.key, now)
      const text = `${alert.name} ${alert.way === 'up' ? 'rose' : 'fell'} to ${price(now)}`
      toast(text, { duration: 10_000, id: alert.key })
      try {
        if ('Notification' in window && Notification.permission === 'granted') new Notification('CoinX', { body: text, icon: alert.image, tag: alert.key })
      } catch { /* Android only allows notifications from a service worker. The message on the page still shows. */ }
    }
  })
  return null
}

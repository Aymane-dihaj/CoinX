import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CommandPalette, type CommandItem } from '@/components/arc/command-palette/command-palette'
import { percent, price } from '@/lib/format'
import { changeOf, useMarket, type MarketCoin } from '@/lib/market'
import { CoinLogo } from './race/ui'

const PAGES: CommandItem[] = [
  { id: 'page:/dashboard', label: 'Dashboard', group: 'Pages' },
  { id: 'page:/portfolio', label: 'Portfolio', group: 'Pages' },
  { id: 'page:/alerts', label: 'Price alerts', group: 'Pages' },
  { id: 'page:/compare', label: 'Compare coins', group: 'Pages' },
  { id: 'page:/saved', label: 'Saved coins', group: 'Pages' },
  { id: 'page:/latest_news', label: 'News', group: 'Pages' },
]

type Pick = (coin: MarketCoin) => void

/** Opens the search. Give it a function to pick a coin instead of going to its page. */
export const openSearch = (onPick?: Pick) => window.dispatchEvent(new CustomEvent('coinx:search', { detail: onPick }))

function Results({ onDone, onPick }: { onDone: () => void; onPick?: Pick }) {
  const navigate = useNavigate()
  const { coins } = useMarket()
  const items = useMemo<CommandItem[]>(() => [
    ...coins.map((coin) => ({
      id: `coin:${coin.id}`,
      label: coin.name,
      description: `${price(coin.current_price)}, ${percent(changeOf(coin, '24h'))} today`,
      group: 'Coins',
      keywords: [coin.symbol],
      icon: <CoinLogo src={coin.image} size={18} />,
    })),
    ...(onPick ? [] : PAGES),
  ], [coins, onPick])

  return (
    <CommandPalette
      autoFocus
      label={onPick ? 'Pick a coin' : 'Search coins and pages'}
      placeholder={onPick ? 'Pick a coin' : 'Find a coin or a page'}
      items={items}
      onClose={onDone}
      onSelect={(item) => {
        const value = item.id.slice(5)
        const coin = coins.find((c) => c.id === value)
        onDone()
        if (item.id.startsWith('page:')) navigate(value)
        else if (onPick && coin) onPick(coin)
        else navigate(`/coin/${value}`)
      }}
    />
  )
}

/** Ctrl+K from anywhere. A native dialog gives us focus handling and Escape for free. */
export function CoinSearch() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [state, setState] = useState<{ open: boolean; onPick?: Pick }>({ open: false })
  useEffect(() => {
    const open = (onPick?: Pick) => { setState({ open: true, onPick }); if (!dialog.current?.open) dialog.current?.showModal() }
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); if (!dialog.current?.open) open() }
    }
    const onAsk = (event: Event) => { const pick = (event as CustomEvent).detail; open(typeof pick === 'function' ? pick : undefined) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('coinx:search', onAsk)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('coinx:search', onAsk) }
  }, [])
  const close = () => dialog.current?.close()

  return (
    <dialog
      ref={dialog}
      aria-label="Search"
      onClose={() => setState({ open: false })}
      onClick={(event) => { if (event.target === dialog.current) close() }}
      className="on-ink m-0 mx-auto mt-[12vh] w-[min(600px,calc(100vw-24px))] max-w-none overflow-visible bg-transparent p-0 text-track backdrop:bg-ink/40"
    >
      {state.open && <Results onDone={close} onPick={state.onPick} />}
    </dialog>
  )
}

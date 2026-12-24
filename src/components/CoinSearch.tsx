import { useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { CommandPalette, type CommandItem } from '@/components/arc/command-palette/command-palette'
import { percent, price } from '@/lib/format'
import { changeOf, useMarket } from '@/lib/market'

const PAGES: CommandItem[] = [
  { id: 'page:/dashboard', label: 'Dashboard', group: 'Pages' },
  { id: 'page:/compare', label: 'Compare coins', group: 'Pages' },
  { id: 'page:/saved', label: 'Saved coins', group: 'Pages' },
  { id: 'page:/latest_news', label: 'News', group: 'Pages' },
]

export const openSearch = () => window.dispatchEvent(new Event('coinx:search'))

function Results({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate()
  const { coins } = useMarket()
  const items = useMemo<CommandItem[]>(() => [
    ...coins.map((coin) => ({
      id: `coin:${coin.id}`,
      label: coin.name,
      description: `${price(coin.current_price)}  ${percent(changeOf(coin, '24h'))} today`,
      group: 'Coins',
      keywords: [coin.symbol],
      icon: <img src={coin.image.replace('/large/', '/small/')} alt="" width={18} height={18} loading="lazy" />,
    })),
    ...PAGES,
  ], [coins])

  return (
    <CommandPalette
      autoFocus
      label="Search coins and pages"
      placeholder="Search a coin, like BTC or Solana"
      items={items}
      onClose={onDone}
      onSelect={(item) => {
        const [kind, value] = [item.id.slice(0, 4), item.id.slice(5)]
        onDone()
        navigate(kind === 'coin' ? `/coin/${value}` : value)
      }}
    />
  )
}

/** Ctrl+K from anywhere. A native dialog gives us focus handling and Escape for free. */
export function CoinSearch() {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const open = () => { if (!dialog.current?.open) dialog.current?.showModal() }
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); open() }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('coinx:search', open)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('coinx:search', open) }
  }, [])
  const close = () => dialog.current?.close()

  return (
    <dialog
      ref={dialog}
      aria-label="Search"
      onClick={(event) => { if (event.target === dialog.current) close() }}
      className="m-0 mx-auto mt-[12vh] w-[min(560px,calc(100vw-24px))] max-w-none overflow-visible bg-transparent p-0 font-sora text-foreground backdrop:bg-black/60"
    >
      <Results onDone={close} />
    </dialog>
  )
}

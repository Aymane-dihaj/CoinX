import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { openSearch } from './CoinSearch'

const LINKS = [
  ['/dashboard', 'Dashboard'],
  ['/compare', 'Compare'],
  ['/play', 'Play'],
  ['/portfolio', 'Portfolio'],
  ['/saved', 'Saved'],
  ['/alerts', 'Alerts'],
  ['/latest_news', 'News'],
] as const

const mac = /Mac|iPhone|iPad/.test(navigator.platform)

export function SiteNav() {
  const [open, setOpen] = useState(false)
  return (
    <header className="relative z-30">
      <div className="flex h-[72px] items-center gap-5 px-4 md:px-6">
        <Link to="/" aria-label="CoinX, home" className="flex items-center text-[26px] font-extrabold leading-none tracking-tight" style={{ fontStretch: '112%' }}>
          Coin<span className="ml-0.5 bg-ink px-1.5 py-1 text-track">X</span>
        </Link>
        <nav aria-label="Main" className="ml-3 hidden items-center text-[15px] font-semibold lg:flex">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => cn('flex h-11 items-center px-3.5', isActive ? 'bg-ink text-track' : 'hover:bg-under')}>{label}</NavLink>
          ))}
        </nav>
        <button type="button" onClick={() => openSearch()} className="ml-auto flex h-11 items-center gap-4 border-2 border-ink px-4 text-[15px] font-semibold hover:bg-under">
          Find a coin
          <kbd className="hidden font-sans text-sm font-medium md:inline">{mac ? '⌘ K' : 'Ctrl K'}</kbd>
        </button>
        <button type="button" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)} className="h-11 font-bold lg:hidden">{open ? 'Close' : 'Menu'}</button>
      </div>
      {open && (
        <nav id="site-menu" aria-label="Main" className="on-ink absolute inset-x-0 top-[72px] grid bg-ink px-4 pb-6 pt-2 text-track lg:hidden">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => cn('headline border-b border-border py-4 text-3xl', isActive && 'underline decoration-4 underline-offset-8')}>{label}</NavLink>
          ))}
        </nav>
      )}
    </header>
  )
}

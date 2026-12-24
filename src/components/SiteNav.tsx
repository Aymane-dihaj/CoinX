import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { openSearch } from './CoinSearch'

const LINKS = [
  ['/dashboard', 'Dashboard'],
  ['/compare', 'Compare'],
  ['/saved', 'Saved'],
  ['/latest_news', 'News'],
] as const

const mac = /Mac|iPhone|iPad/.test(navigator.platform)

/** Takes its colours from the page around it. `mark` is the colour of the X. */
export function SiteNav({ className, mark = '#FFD700' }: { className?: string; mark?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <header className={cn('relative z-30 font-sora', className)}>
      <div className="flex h-16 items-center gap-6 px-4 md:px-6">
        <Link to="/" className="text-2xl font-bold tracking-tight">Coin<span style={{ color: mark }}>X</span></Link>
        <nav aria-label="Main" className="hidden items-center gap-1 text-sm md:flex">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => cn('rounded-md px-3 py-2 transition-opacity hover:opacity-100', isActive ? 'font-semibold' : 'opacity-70')}>{label}</NavLink>
          ))}
        </nav>
        <button type="button" onClick={openSearch} className="ml-auto flex h-10 items-center gap-3 rounded-lg border border-current/20 px-3 text-sm" style={{ borderColor: 'color-mix(in srgb, currentColor 28%, transparent)' }}>
          <span>Find a coin</span>
          <kbd className="hidden font-sora text-xs opacity-70 md:inline">{mac ? '⌘ K' : 'Ctrl K'}</kbd>
        </button>
        <button type="button" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)} className="h-10 text-sm font-semibold md:hidden">{open ? 'Close' : 'Menu'}</button>
      </div>
      {open && (
        <nav id="site-menu" aria-label="Main" className="absolute inset-x-0 top-16 grid bg-background px-4 pb-4 shadow-xl md:hidden">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => cn('border-b border-border py-4 text-lg', isActive && 'font-semibold')}>{label}</NavLink>
          ))}
        </nav>
      )}
    </header>
  )
}

import { useEffect, type ReactNode } from 'react'
import { SiteNav } from './SiteNav'

export function Page({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => { document.title = title === 'CoinX' ? title : `${title} | CoinX` }, [title])
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteNav />
      <main className="flex-1 px-4 md:px-6">{children}</main>
      <footer className="mt-24 flex flex-wrap justify-between gap-x-8 gap-y-2 border-t-2 border-ink px-4 py-6 text-sm font-semibold md:px-6">
        <p>Made by Nozel</p>
        <p>
          Prices from <a className="underline underline-offset-4" href="https://www.coingecko.com" target="_blank" rel="noreferrer">CoinGecko</a>.{' '}
          <a className="underline underline-offset-4" href="https://github.com/Aymane-dihaj/CoinX" target="_blank" rel="noreferrer">Code on GitHub</a>
        </p>
      </footer>
    </div>
  )
}

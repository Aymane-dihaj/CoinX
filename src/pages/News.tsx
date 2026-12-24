import { useEffect, useMemo, useState } from 'react'
import { Page } from '@/components/Page'
import { Button, Lead, Segmented } from '@/components/race/ui'
import type { Story } from '@/lib/news'
import { ago, loadNews } from '@/lib/news'

export default function News() {
  const [stories, setStories] = useState<Story[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [source, setSource] = useState('All')
  const load = () => { setFailed(false); loadNews().then(setStories, () => setFailed(true)) }
  useEffect(load, [])
  const sources = useMemo(() => ['All', ...new Set((stories ?? []).map((s) => s.source))].map((s) => [s, s] as const), [stories])
  const shown = (stories ?? []).filter((s) => source === 'All' || s.source === source)
  const [first, ...rest] = shown

  return (
    <Page title="News">
      {first ? (
        <article className="grid gap-x-10 gap-y-6 pb-10 pt-2 lg:grid-cols-[1.35fr_1fr] lg:items-end">
          <a href={first.url} target="_blank" rel="noreferrer" className="group block">
            <h1 className="headline text-[clamp(2.1rem,5.2vw,5rem)] leading-[0.95] group-hover:underline group-hover:decoration-[6px] group-hover:underline-offset-8">{first.title}</h1>
            <p className="mt-5 text-lg font-semibold">{first.source}, {ago(first.at)}</p>
          </a>
          {first.image && <img src={first.image} alt="" className="aspect-video w-full object-cover mix-blend-multiply contrast-125 grayscale" />}
        </article>
      ) : (
        <Lead title={failed ? 'No news' : <>Fetching<br />the news</>}>
          {failed && <><p role="status">The news feeds did not answer.</p><Button className="mt-4" onClick={load}>Try again</Button></>}
        </Lead>
      )}
      {stories && stories.length > 0 && <Segmented label="Source" options={sources} value={source} onChange={setSource} />}
      <ul className="mt-6 gap-x-12 md:columns-2">
        {rest.map((s) => (
          <li key={s.url} className="break-inside-avoid border-t-2 border-ink">
            <a href={s.url} target="_blank" rel="noreferrer" className="group block py-4">
              <p className="text-xl font-bold leading-snug group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{s.title}</p>
              <p className="mt-1.5 text-sm font-medium text-ink-soft">{s.source}, {ago(s.at)}</p>
            </a>
          </li>
        ))}
      </ul>
    </Page>
  )
}

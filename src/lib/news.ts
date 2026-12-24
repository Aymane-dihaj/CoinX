export interface Story { title: string; url: string; source: string; at: number; image: string | null }

let kept: { at: number; stories: Promise<Story[]> } | null = null

export function loadNews(): Promise<Story[]> {
  if (kept && Date.now() - kept.at < 5 * 60_000) return kept.stories
  const stories = fetch('/api/news').then(async (r) => {
    if (!r.ok) throw new Error('The news feeds did not answer')
    return ((await r.json()) as { stories: Story[] }).stories
  })
  kept = { at: Date.now(), stories }
  stories.catch(() => { kept = null })
  return stories
}

export function ago(at: number) {
  const minutes = Math.max(1, Math.round((Date.now() - at) / 60_000))
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  const days = Math.round(hours / 24)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}

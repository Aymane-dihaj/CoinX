// Reads the public feeds of three crypto news sites and returns one short list.
// Runs as a Vercel function, because browsers may not read these feeds directly. No key needed.
export const config = { runtime: 'edge' }

const FEEDS = [
  ['Cointelegraph', 'https://cointelegraph.com/rss'],
  ['Decrypt', 'https://decrypt.co/feed'],
  ['The Block', 'https://www.theblock.co/rss.xml'],
] as const

export interface Story { title: string; url: string; source: string; at: number; image: string | null }

const decode = (text: string) => text
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]*>/g, '')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .trim()
const field = (item: string, tag: string) => decode(item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? '')
const https = (value: string | undefined) => { const url = decode(value ?? ''); return url.startsWith('https://') ? url : null }

async function read([source, feed]: (typeof FEEDS)[number]): Promise<Story[]> {
  const response = await fetch(feed, { signal: AbortSignal.timeout(8_000), headers: { 'user-agent': 'news-reader' } })
  if (!response.ok) throw new Error(`${source} answered ${response.status}`)
  const xml = await response.text()
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? []).flatMap((item) => {
    const url = https(field(item, 'link'))
    const title = field(item, 'title')
    const at = Date.parse(field(item, 'pubDate'))
    const image = https(item.match(/<(?:media:content|enclosure|media:thumbnail)[^>]*\surl="([^"]+)"/)?.[1])
    return url && title && at ? [{ title, url, source, at, image }] : []
  })
}

export default async function handler() {
  const answers = await Promise.allSettled(FEEDS.map(read))
  const stories = answers.flatMap((a) => (a.status === 'fulfilled' ? a.value : [])).sort((a, b) => b.at - a.at).slice(0, 45)
  return new Response(JSON.stringify({ stories }), {
    status: stories.length ? 200 : 502,
    headers: { 'content-type': 'application/json', 'cache-control': stories.length ? 'public, s-maxage=300, stale-while-revalidate=3600' : 'no-store' },
  })
}

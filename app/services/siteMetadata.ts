import { decodeHTML, decodeHTMLAttribute } from 'entities'
import type { SiteMetadata } from '../lib/linkCard'

const TIMEOUT_MS = 5000
const MAX_BYTES = 1024 * 1024

// Same order as https://github.com/fabon-f/fetch-site-metadata
const TITLE_TAGS = ['og:title', 'twitter:title']
const DESCRIPTION_TAGS = [
  'og:description',
  'description',
  'twitter:description',
]
const IMAGE_TAGS = [
  'og:image:secure_url',
  'og:image:url',
  'og:image',
  'twitter:image',
  'thumbnail',
]

const toImageUrl = (src: string | undefined, baseUrl: string) => {
  if (!src || !URL.canParse(src, baseUrl)) return
  const url = new URL(src, baseUrl)
  return url.protocol === 'https:' ? url.href : undefined
}

/** `metaTags` and `titleTag` are as written in the HTML, not decoded yet */
export const toSiteMetadata = (
  metaTags: Map<string, string>,
  titleTag: string,
  baseUrl: string,
): SiteMetadata | undefined => {
  // HTMLRewriter garbles pages that name another charset only in a meta tag
  const clean = (text: string, decode: (text: string) => string) =>
    text.includes('\uFFFD') ? '' : decode(text).replace(/\s+/g, ' ').trim()
  const pick = (names: string[]) =>
    names
      .map((name) => clean(metaTags.get(name) ?? '', decodeHTMLAttribute))
      .find(Boolean)

  const title = pick(TITLE_TAGS) ?? clean(titleTag, decodeHTML)
  if (!title) return
  return {
    title,
    description: pick(DESCRIPTION_TAGS),
    image: toImageUrl(pick(IMAGE_TAGS), baseUrl),
  }
}

const readHead = async (response: Response) => {
  const metaTags = new Map<string, string>()
  let titleTag = ''
  let titles = 0
  let done = false

  const reader = new HTMLRewriter()
    .on('meta[content]', {
      element(el) {
        const name = el.getAttribute('property') ?? el.getAttribute('name')
        const key = name?.toLowerCase()
        if (key && !metaTags.has(key)) {
          metaTags.set(key, el.getAttribute('content') ?? '')
        }
      },
    })
    .on('title', {
      element() {
        titles++
      },
      text({ text }) {
        if (titles === 1) titleTag += text
      },
    })
    .on('body', {
      element() {
        done = true
      },
    })
    .transform(response)
    .body?.getReader()

  let bytes = 0
  while (reader && !done && bytes < MAX_BYTES) {
    const chunk = await reader.read()
    if (chunk.done) break
    bytes += chunk.value.byteLength
  }
  // The rest of the page is not needed
  await reader?.cancel().catch(() => {})

  return { metaTags, titleTag }
}

export const fetchSiteMetadata = async (
  url: string,
): Promise<SiteMetadata | undefined> => {
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'text/html',
        'User-Agent': 'Mozilla/5.0 (compatible; LinkCardBot/1.0)',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const type = response.headers.get('Content-Type') ?? ''
    if (!response.ok || !type.includes('html')) {
      await response.body?.cancel()
      return
    }
    const { metaTags, titleTag } = await readHead(response)
    return toSiteMetadata(metaTags, titleTag, response.url || url)
  } catch (e) {
    console.error(`Failed to fetch metadata of ${url}:`, e)
    return
  }
}

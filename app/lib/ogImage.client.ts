import type { RenderOptions } from 'takumi-js'
import { type OgPost, ogImageHtml, ogImageText } from './ogImage'

type LoadFallbacks = NonNullable<RenderOptions['loadFallbacks']>

const loadSvg = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to load ${url}`)
  return `data:image/svg+xml,${encodeURIComponent(await res.text())}`
}

export const renderOgImage = async (post: OgPost): Promise<Blob> => {
  // The renderer is several megabytes, so load it only when it is needed
  const [{ render, defaultFallbacks }, { googleFonts }, icon] =
    await Promise.all([
      import('takumi-js'),
      import('takumi-js/helpers'),
      loadSvg('/favicon.svg'),
    ])

  // takumi would draw a box for what it cannot load, and report a success
  const loadFallbacks: LoadFallbacks = async (fallbacks) => {
    const missing = fallbacks.filter(({ type }) => type === 'text')
    if (missing.length > 0) {
      const characters = missing.map(({ grapheme }) => grapheme).join('')
      throw new Error(`The font does not have ${characters}`)
    }
    const emoji = (await defaultFallbacks()(fallbacks)) ?? []
    return Promise.all(
      emoji.map(async (asset) =>
        asset.type === 'image' && typeof asset.src === 'string'
          ? { ...asset, src: await loadSvg(asset.src) }
          : asset,
      ),
    )
  }

  const fonts = await googleFonts({
    families: [{ name: 'Noto Sans JP', weight: [400, 700] }],
    text: ogImageText(post),
    // Drops the User-Agent that takumi sets. Safari sends it, and Google Fonts
    // does not allow requests from other sites to have it
    fetch: (url, init) => fetch(url, { signal: init?.signal ?? null }),
  })
  const png = await render(ogImageHtml({ ...post, icon }), {
    width: 1200,
    height: 630,
    fonts,
    loadFallbacks,
  })
  return new Blob([png], { type: 'image/png' })
}

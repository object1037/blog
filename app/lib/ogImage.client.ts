import { type OgPost, ogImageHtml, ogImageText } from './ogImage'

const loadIcon = async () => {
  const res = await fetch('/favicon.svg')
  if (!res.ok) throw new Error('Failed to load the icon')
  return `data:image/svg+xml,${encodeURIComponent(await res.text())}`
}

export const renderOgImage = async (post: OgPost): Promise<Blob> => {
  // The renderer is several megabytes, so load it only when it is needed
  const [{ render }, { googleFonts }, icon] = await Promise.all([
    import('takumi-js'),
    import('takumi-js/helpers'),
    loadIcon(),
  ])
  const fonts = await googleFonts({
    families: [{ name: 'Noto Sans JP', weight: [400, 700] }],
    text: ogImageText(post),
  })
  const png = await render(ogImageHtml({ ...post, icon }), {
    width: 1200,
    height: 630,
    fonts,
  })
  return new Blob([png], { type: 'image/png' })
}

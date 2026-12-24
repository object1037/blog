import MarkdownIt from 'markdown-it'

const { escapeHtml } = MarkdownIt().utils

export type CardLink = { url: string; label: string }

export type SiteMetadata = {
  title: string
  description: string | undefined
  image: string | undefined
}

/** Without `metadata`, a skeleton that only has the URL filled in */
export const linkCardHtml = (
  { url, label }: CardLink,
  metadata?: SiteMetadata,
) => {
  const { title = '', description = '', image } = metadata ?? {}
  const img = image
    ? `<img src="${escapeHtml(image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentElement.remove()" />`
    : ''
  const hasImageArea = !metadata || image

  return `<a class="link_card" href="${escapeHtml(url)}">
<span class="link_card_text">
<span class="link_card_title">${escapeHtml(title)}</span>
<span class="link_card_description">${escapeHtml(description)}</span>
<span class="link_card_url">${escapeHtml(label)}</span>
</span>
${hasImageArea ? `<span class="link_card_image">${img}</span>\n` : ''}</a>
`
}

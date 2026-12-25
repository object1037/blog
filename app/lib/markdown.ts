import createMarkdownIt, { type MarkdownIt, type Token } from 'markdown-it'
import anchor from 'markdown-it-anchor'
import type { ContainerOpts } from 'markdown-it-container'
import container from 'markdown-it-container'
import footnote from 'markdown-it-footnote'
import { thumbHashToDataURL } from 'thumbhash'
import * as v from 'valibot'
import { css } from '../../styled-system/css'
import { extractFrontmatter } from './frontmatter'
import { imageFileNameRegex, imageFileNameSchema } from './imageFile'
import { type CardLink, linkCardHtml } from './linkCard'

const { escapeHtml } = createMarkdownIt().utils

const createRenderer = (onCodeBlock?: () => void) => {
  const md = createMarkdownIt({
    highlight() {
      onCodeBlock?.()
      return ''
    },
    linkify: true,
  })
  md.use(container, 'note', noteOption)
    .use(container, 'details', detailsOption)
    .use(anchor, {
      level: [1, 2, 3, 4],
      tabIndex: false,
    })
    .use(footnote)
    .use(linkCard)

  md.renderer.rules.footnote_block_open = () =>
    '<section class="footnotes" aria-label="Footnotes">\n<ol>\n'
  // The default numbers repeated references as [1:1]
  md.renderer.rules.footnote_caption = (tokens, idx) =>
    `[${Number(tokens[idx]?.meta?.id) + 1}]`

  md.renderer.rules.image = (tokens, idx, options, env, slf) => {
    const token = tokens[idx]
    if (!token) return ''

    const src = String(token.attrGet('src') ?? '')
    const title = escapeHtml(String(token.attrGet('title') ?? ''))
    const alt = escapeHtml(
      slf.renderInlineAsText(token.children ?? [], options, env),
    )

    const result = v.safeParse(imageFileNameSchema, src)
    if (!result.success) {
      return `<img src="${escapeHtml(src)}" alt="${alt}" title="${title}" loading="lazy" decoding="async" />`
    }
    const [_fileName, _imageName, hash, width, height] =
      imageFileNameRegex.exec(result.output) ?? []
    let placeholderUrl = ''

    try {
      if (hash) {
        const base64 = hash.replace(/\./g, '+').replace(/_/g, '/')
        const padLength = (4 - (base64.length % 4)) % 4
        const padded = base64.padEnd(base64.length + padLength, '=')
        const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
        placeholderUrl = thumbHashToDataURL(bytes)
      }
    } catch (error) {
      console.error('Error generating placeholder image:', error)
    }

    const wrapperStyle = css({
      bgSize: 'cover',
      bgPosition: 'center',
    })
    const imageStyle = css({
      opacity: 0,
      transition: 'opacity',
    })

    return `<div class="picture ${wrapperStyle}" style="background-image: url(${placeholderUrl})">
  <img onload="this.classList.remove('${css({ opacity: 0 })}')" class="${imageStyle}" src="${escapeHtml(src)}" alt="${alt}" title="${title}" width="${width}" height="${height}" loading="lazy" decoding="async" />
</div>`
  }

  return md
}

/** A card's `html` is its skeleton, to be filled in from the page it links to */
export type MarkdownPart = { html: string; link?: CardLink }

/** Split the document around its link cards */
export const markdownToParts = (markdown: string) => {
  let hasCodeBlock = false
  const md = createRenderer(() => {
    hasCodeBlock = true
  })
  const { content } = extractFrontmatter(markdown)

  const env = {}
  const tokens = md.parse(content, env)
  const render = (start: number, end?: number) =>
    md.renderer.render(tokens.slice(start, end), md.options, env)

  const parts: MarkdownPart[] = []
  let start = 0
  tokens.forEach((token, i) => {
    if (token.type !== 'link_card') return
    if (start < i) parts.push({ html: render(start, i) })
    parts.push({ html: render(i, i + 1), link: getCardLink(token) })
    start = i + 1
  })
  if (start < tokens.length) parts.push({ html: render(start) })

  return { parts, hasCodeBlock }
}

/** Footnotes are gathered from all over the source, so they have no `line` */
export type MarkdownBlock = { html: string; line: number | undefined }

/** Render each top-level block separately, with its line number in `markdown` */
export const markdownToBlocks = (markdown: string): MarkdownBlock[] => {
  const md = createRenderer()
  const { content } = extractFrontmatter(markdown)
  const frontmatter = markdown.slice(0, markdown.length - content.length)
  const firstLine = frontmatter.split('\n').length - 1

  const env = {}
  const tokens = md.parse(content, env)
  const blocks: MarkdownBlock[] = []
  let start = 0
  let depth = 0
  tokens.forEach((token, i) => {
    depth += token.nesting
    if (depth > 0) return
    const line = tokens[start]?.map?.[0]
    blocks.push({
      html: md.renderer.render(tokens.slice(start, i + 1), md.options, env),
      line: line === undefined ? undefined : firstLine + line,
    })
    start = i + 1
  })

  return blocks
}

/** What the `linkCard` plugin has put in its tokens */
const getCardLink = (token: Token) => token.meta as CardLink

/** The link of a paragraph that has nothing but a bare URL */
const getBareLink = (inline: Token | undefined): CardLink | undefined => {
  const [open, text, close] = inline?.children ?? []
  if (inline?.children?.length !== 3 || close?.type !== 'link_close') return
  // Neither [text](url), nor what is linked without a scheme
  if (open?.info !== 'auto' || !/^<?https?:\/\//i.test(inline.content)) return

  return {
    url: String(open.attrGet('href') ?? ''),
    label: (text?.content ?? '')
      .replace(/^https?:\/\//i, '')
      .replace(/\/$/, ''),
  }
}

const linkCard = (md: MarkdownIt) => {
  md.core.ruler.push('link_card', (state) => {
    const tokens: Token[] = []
    // Lists, quotes and footnotes keep their links as text
    let excluded = 0
    for (let i = 0; i < state.tokens.length; i++) {
      const token = state.tokens[i]
      if (!token) continue
      if (
        /^(blockquote|bullet_list|ordered_list|footnote)_(open|close)$/.test(
          token.type,
        )
      ) {
        excluded += token.nesting
      }
      const link =
        token.type === 'paragraph_open' && excluded === 0
          ? getBareLink(state.tokens[i + 1])
          : undefined
      if (!link) {
        tokens.push(token)
        continue
      }
      const card = new state.Token('link_card', '', 0)
      card.block = true
      card.map = token.map
      card.level = token.level
      card.meta = link
      tokens.push(card)
      i += 2 // The rest of the paragraph
    }
    state.tokens = tokens
  })

  md.renderer.rules.link_card = (tokens, idx) => {
    const token = tokens[idx]
    return token ? linkCardHtml(getCardLink(token)) : ''
  }
}

const detailsPattern = /^details\s+(.*)$/
const detailsOption: ContainerOpts = {
  validate: (params: string) => {
    return detailsPattern.test(params.trim())
  },
  render: (tokens: Token[], idx: number) => {
    const summary = tokens[idx]?.info.trim().match(detailsPattern)?.[1]

    if (tokens[idx]?.nesting === 1) {
      return `<details><summary>${escapeHtml(summary ?? '')}</summary>\n`
    }
    return '</details>\n'
  },
}

const notePattern = /^note\s*(info|warn|danger)?$/
const noteOption: ContainerOpts = {
  validate: (params: string) => {
    return notePattern.test(params.trim())
  },
  render: (tokens: Token[], idx: number) => {
    const type = tokens[idx]?.info.trim().match(notePattern)?.[1] ?? 'info'
    if (tokens[idx]?.nesting === 1) {
      return `<aside class='note ${type}'><div>\n`
    }
    return '</div></aside>\n'
  },
}

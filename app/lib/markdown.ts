import MarkdownIt from 'markdown-it'
import type { Token } from 'markdown-it/index.js'
import anchor from 'markdown-it-anchor'
import type { ContainerOpts } from 'markdown-it-container'
import container from 'markdown-it-container'
import { thumbHashToDataURL } from 'thumbhash'
import * as v from 'valibot'
import { css } from '../../styled-system/css'
import { extractFrontmatter } from './frontmatter'
import { imageFileNameRegex, imageFileNameSchema } from './imageFile'

const { escapeHtml } = MarkdownIt().utils

const createRenderer = (onCodeBlock?: () => void) => {
  const md = MarkdownIt({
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

  md.renderer.rules.image = (tokens, idx, options, env, slf) => {
    const token = tokens[idx]
    if (!token) return ''

    const src = token?.attrGet('src') || ''
    const title = token?.attrGet('title') || ''
    const alt = slf.renderInlineAsText(token.children ?? [], options, env)

    const result = v.safeParse(imageFileNameSchema, src)
    if (!result.success) {
      return `<img src="${src}" alt="${alt}" title="${title}" loading="lazy" decoding="async" />`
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
  <img onload="this.classList.remove('${css({ opacity: 0 })}')" class="${imageStyle}" src="${src}" alt="${alt}" title="${title}" width="${width}" height="${height}" loading="lazy" decoding="async" />
</div>`
  }

  return md
}

export const markdownToHtml = (markdown: string) => {
  let hasCodeBlock = false
  const md = createRenderer(() => {
    hasCodeBlock = true
  })
  const { content } = extractFrontmatter(markdown)

  const html = md.render(content)

  return { html, hasCodeBlock }
}

export type MarkdownBlock = { html: string; line: number }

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
    blocks.push({
      html: md.renderer.render(tokens.slice(start, i + 1), md.options, env),
      line: firstLine + (tokens[start]?.map?.[0] ?? 0),
    })
    start = i + 1
  })

  return blocks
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

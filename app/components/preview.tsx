import { type RefObject, useEffect, useMemo } from 'hono/jsx'
import { css } from '../../styled-system/css'
import { highlightCodeBlocks } from '../lib/highlight.client'
import type { MarkdownBlock } from '../lib/markdown'

const PreviewBlock = ({ html, line }: MarkdownBlock) => {
  // A new object would reset the DOM, reloading images and closing <details>
  const innerHtml = useMemo(() => ({ __html: html }), [html])
  return <div data-line={line} dangerouslySetInnerHTML={innerHtml} />
}

export const Preview = ({
  blocks,
  paneRef,
}: {
  blocks: MarkdownBlock[]
  paneRef: RefObject<HTMLDivElement | null>
}) => {
  useEffect(() => {
    if (paneRef.current) highlightCodeBlocks(paneRef.current)
  }, [blocks])

  const container = css({
    h: '3xl',
    overflow: 'auto',
    overflowAnchor: 'none',
    borderWidth: '1px',
    borderColor: 'neutral.200',
    rounded: 'lg',
    p: '6',
  })

  // Key by content so that unchanged blocks keep their DOM while typing
  const seen = new Map<string, number>()
  const keyOf = (html: string) => {
    const count = seen.get(html) ?? 0
    seen.set(html, count + 1)
    return `${count}:${html}`
  }

  return (
    <div class={container} ref={paneRef}>
      <div class="markdown_wrapper">
        {blocks.map(({ html, line }) => (
          <PreviewBlock key={keyOf(html)} html={html} line={line} />
        ))}
      </div>
    </div>
  )
}

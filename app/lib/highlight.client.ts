import { type ColoredRange, getColoredRanges, tokenTypes } from './highlight'

const paint = (codeBlock: HTMLElement, ranges: ColoredRange[]) => {
  const text = codeBlock.firstChild
  if (!text) return
  for (const { type, start, end } of ranges) {
    const range = new Range()
    range.setStart(text, start)
    range.setEnd(text, end)
    CSS.highlights.get(type)?.add(range)
  }
}

export const initHighlighter = () => {
  tokenTypes.forEach((tokenType) => {
    if (!CSS.highlights.has(tokenType)) {
      CSS.highlights.set(tokenType, new Highlight())
    }
  })
}

export const highlight = (
  codeBlock: HTMLElement | null,
  content: string,
  language: string,
  reset: boolean = true,
) => {
  if (!codeBlock) return

  const ranges = getColoredRanges(content, language)
  if (!ranges) return

  if (reset) {
    tokenTypes.forEach((tokenType) => {
      CSS.highlights.get(tokenType)?.forEach((range, key, parent) => {
        if (
          range.startContainer.parentElement?.nextElementSibling?.tagName ===
          'TEXTAREA'
        ) {
          parent.delete(key)
        }
      })
    })
  }

  paint(codeBlock, ranges)
}

/** Repaint every code block under `root`, dropping ranges of replaced ones */
export const highlightCodeBlocks = (root: HTMLElement) => {
  initHighlighter()
  for (const tokenType of tokenTypes) {
    CSS.highlights.get(tokenType)?.forEach((range, key, parent) => {
      if (root.contains(range.startContainer)) {
        parent.delete(key)
      }
    })
  }
  for (const codeBlock of root.querySelectorAll<HTMLElement>('pre code')) {
    const language = codeBlock.className.replace('language-', '')
    highlight(codeBlock, codeBlock.textContent, language, false)
  }
}

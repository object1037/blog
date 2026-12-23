import { mapScroll } from './scrollSync'

type Side = 'editor' | 'preview'

const getMaxScroll = (pane: HTMLElement) =>
  pane.scrollHeight - pane.clientHeight

const getOffsetInPane = (pane: HTMLElement, target: HTMLElement | Range) =>
  target.getBoundingClientRect().top -
  pane.getBoundingClientRect().top +
  pane.scrollTop

/** Measure where each previewed block starts in both panes */
const measureBlocks = (
  editor: HTMLElement,
  source: HTMLElement,
  preview: HTMLElement,
) => {
  const text = source.firstChild
  if (!text?.textContent) return []

  const lineStarts = [0]
  for (const { index } of text.textContent.matchAll(/\n/g)) {
    lineStarts.push(index + 1)
  }

  const range = new Range()
  const positions: Record<Side, number>[] = []
  for (const block of preview.querySelectorAll<HTMLElement>('[data-line]')) {
    const start = lineStarts[Number(block.dataset.line)]
    if (start === undefined || start >= text.textContent.length) continue
    range.setStart(text, start)
    range.setEnd(text, start + 1)
    positions.push({
      editor: getOffsetInPane(editor, range),
      preview: getOffsetInPane(preview, block),
    })
  }
  return positions
}

/**
 * Keep the editor and the preview scrolled to the same content.
 * `source` is the element whose only text node is the Markdown source.
 */
export const createScrollSync = (
  editor: HTMLElement,
  source: HTMLElement,
  preview: HTMLElement,
) => {
  const panes = { editor, preview }
  // Positions set by the sync itself, to tell them apart from user scrolls
  const synced: Partial<Record<Side, number>> = {}
  let leader: Side = 'editor'

  const syncFrom = (from: Side) => {
    const to = from === 'editor' ? 'preview' : 'editor'
    leader = from
    delete synced[from]
    panes[to].scrollTop = mapScroll(
      panes[from].scrollTop,
      measureBlocks(editor, source, preview).map((position) => ({
        from: position[from],
        to: position[to],
      })),
      getMaxScroll(panes[from]),
      getMaxScroll(panes[to]),
    )
    synced[to] = panes[to].scrollTop
  }

  const handleScroll = (side: Side) => {
    const expected = synced[side]
    if (
      expected !== undefined &&
      Math.abs(panes[side].scrollTop - expected) < 1
    ) {
      return
    }
    syncFrom(side)
  }
  const onEditorScroll = () => handleScroll('editor')
  const onPreviewScroll = () => handleScroll('preview')
  editor.addEventListener('scroll', onEditorScroll, { passive: true })
  preview.addEventListener('scroll', onPreviewScroll, { passive: true })

  // Window resizes, images loaded late, <details> toggled in the preview
  const observer = new ResizeObserver(() => syncFrom(leader))
  for (const pane of [editor, preview]) {
    observer.observe(pane)
    for (const child of pane.children) observer.observe(child)
  }

  return {
    syncFrom,
    destroy: () => {
      editor.removeEventListener('scroll', onEditorScroll)
      preview.removeEventListener('scroll', onPreviewScroll)
      observer.disconnect()
    },
  }
}

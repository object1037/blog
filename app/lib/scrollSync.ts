export type Anchor = { from: number; to: number }

/**
 * Convert a scroll position to the matching one in the other pane.
 * `anchors` are positions of the same content in both panes, in document order.
 */
export const mapScroll = (
  position: number,
  anchors: Anchor[],
  maxFrom: number,
  maxTo: number,
) => {
  if (position <= 0 || maxFrom <= 0 || maxTo <= 0) return 0
  if (position >= maxFrom) return maxTo

  let prev: Anchor = { from: 0, to: 0 }
  let next: Anchor = { from: maxFrom, to: maxTo }
  for (const anchor of anchors) {
    // Unreachable anchors are skipped so that both panes hit the bottom together
    if (anchor.from >= maxFrom || anchor.to >= maxTo) break
    if (anchor.from <= prev.from || anchor.to < prev.to) continue
    if (anchor.from > position) {
      next = anchor
      break
    }
    prev = anchor
  }

  const ratio = (position - prev.from) / (next.from - prev.from)
  return prev.to + ratio * (next.to - prev.to)
}

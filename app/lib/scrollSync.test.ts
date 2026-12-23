import { expect, test } from 'vitest'
import { mapScroll } from './scrollSync'

const anchors = [
  { from: 100, to: 20 },
  { from: 200, to: 620 },
]

test('aligns anchors and interpolates between them', () => {
  expect(mapScroll(100, anchors, 1000, 2000)).toBe(20)
  expect(mapScroll(150, anchors, 1000, 2000)).toBe(320)
  expect(mapScroll(200, anchors, 1000, 2000)).toBe(620)
})

test('both panes reach the top and the bottom together', () => {
  expect(mapScroll(0, anchors, 1000, 2000)).toBe(0)
  expect(mapScroll(1000, anchors, 1000, 2000)).toBe(2000)
})

test('ignores anchors that either pane cannot scroll to', () => {
  expect(mapScroll(500, anchors, 1000, 400)).toBeLessThan(400)
  expect(mapScroll(1000, anchors, 1000, 400)).toBe(400)
})

test('clamps overscroll and handles panes that do not scroll', () => {
  expect(mapScroll(-30, anchors, 1000, 2000)).toBe(0)
  expect(mapScroll(1200, anchors, 1000, 2000)).toBe(2000)
  expect(mapScroll(0, anchors, 0, 2000)).toBe(0)
  expect(mapScroll(300, anchors, 1000, 0)).toBe(0)
})

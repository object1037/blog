import { expect, test } from 'vitest'
import { ogImageHtml, ogImageText, splitWords } from './ogImage'

test.each([
  [
    'Bluetoothトラックパッド・基板',
    ['Bluetooth', 'トラック', 'パッド・', '基板'],
  ],
  ['「猫」です。', ['「猫」です。']],
  ['変換ができるツールを作った', ['変換ができる', 'ツールを', '作った']],
  ['Hello World', ['Hello World']],
  ['👨‍👩‍👧と犬', ['👨‍👩‍👧と', '犬']],
])('splits "%s" where a line may start', (title, words) => {
  expect(splitWords(title)).toEqual(words)
})

test('shows the title as text, not as HTML', () => {
  const html = ogImageHtml({ title: '<b>&', date: 20250102, icon: 'data:,' })
  expect(html.replaceAll('<wbr>', '')).toContain('&lt;b&gt;&amp;')
  expect(html).toContain('2025-01-02')
  expect(html).toContain('ゆるふわインターネット')
})

test('leaves out the date and the repeated site name without a date', () => {
  const html = ogImageHtml({ title: 'ゆるふわ', icon: 'data:,' })
  expect(html).not.toContain('インターネット')
})

test('asks for every character that is drawn, also the ellipsis', () => {
  const text = ogImageText({ title: '猫', date: 20250102 })
  for (const char of '猫2025-01-02ゆるふわインターネット…') {
    expect(text).toContain(char)
  }
})

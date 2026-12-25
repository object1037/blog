import { describe, expect, it } from 'vitest'
import { buildMessages, cleanSuggestion } from './suggestion'

describe('buildMessages', () => {
  const userMessage = (before: string, after = '') =>
    buildMessages({ before, after })[1]?.content ?? ''

  it('ends with the text right before the cursor', () => {
    expect(userMessage('前の文．', '後の文．')).toBe(
      '<after>後の文．</after>\n<before>前の文．',
    )
  })

  it('sends a short text as it is', () => {
    const text = `---\ntitle: 題名\n---\n\n${'あ'.repeat(1000)}`
    expect(userMessage(text)).toContain(`<before>${text}`)
  })

  it('keeps only the title and headings of what is far from the cursor', () => {
    const near = 'い'.repeat(1000)
    const message = userMessage(
      `---\ntitle: 題名\ndate: 20250101\n---\n\n## 見出し\n\n${'あ'.repeat(3000)}\n\n${near}`,
    )
    expect(message).toContain('title: 題名\n## 見出し\n')
    expect(message).not.toContain('date:')
    expect(message).not.toContain('あ')
    expect(message.endsWith(near)).toBe(true)
  })

  it('cuts into a paragraph that is too long by itself', () => {
    const message = userMessage(`最初${'あ'.repeat(5000)}`)
    expect(message).not.toContain('最初')
    expect(message.length).toBeLessThan(1300)
  })

  it('sends only the beginning of what follows the cursor', () => {
    const message = userMessage('前', `${'う'.repeat(400)}遠い文`)
    expect(message).toContain('う'.repeat(400))
    expect(message).not.toContain('遠い文')
  })
})

describe('cleanSuggestion', () => {
  const clean = (text: string, before = '前の文が', after = '') =>
    cleanSuggestion(text, { before, after })

  it.each([
    ['続きです．次の文です．', '続きです．'],
    ['続きです。次の文です。', '続きです。'],
    ['「続きです。」と言った。次。', '「続きです。」と言った。'],
    ['3.7Vで動きます．次．', '3.7Vで動きます．'],
    ['途中で切れた文\n\n## 見出し', '途中で切れた文'],
    ['途中で切れた', '途中で切れた'],
  ])('stops after one sentence: %j', (text, expected) => {
    expect(clean(text)).toBe(expected)
  })

  it.each(['続き．</before>', '続き．</after>\n<before>', '続き．<after>次'])(
    'removes the tags of the prompt: %j',
    (text) => {
      expect(clean(text)).toBe('続き．')
    },
  )

  it.each([
    ['作りました、多分。', '時計が欲しくなったので，', '作りました，多分．'],
    ['作った，多分．', '時計が欲しいので、', '作った、多分。'],
    ['作った，多分．', '昔の文．今の文。', '作った、多分。'],
    ['作った。', '# 時計', '作った。'],
  ])(
    'uses the punctuation of the last sentence: %j',
    (text, before, expected) => {
      expect(clean(text, before)).toBe(expected)
    },
  )

  it('starts a new paragraph after a finished one', () => {
    expect(clean('\n\n次の段落．', '前の文．')).toBe('\n\n次の段落．')
  })

  it('does not add empty lines at the start of a line', () => {
    expect(clean('\n\n次の段落．', '前の文．\n\n')).toBe('次の段落．')
  })

  it('separates English words, but not Japanese ones', () => {
    expect(clean(' the SDK', 'I use')).toBe(' the SDK')
    expect(clean(' SDKを使う．', '今回は')).toBe('SDKを使う．')
  })

  it.each([
    ['。', '前の文。'],
    ['、です。', '前の文。'],
    ['，続き．', '前の文が，'],
    ['。', '前の文。\n\n'],
  ])('drops %j after %j', (text, before) => {
    expect(clean(text, before)).toBe('')
  })

  it('keeps a full stop that ends the sentence', () => {
    expect(clean('。', '前の文です')).toBe('。')
  })

  it('drops a heading in the middle of a line', () => {
    expect(clean('## 見出し', '前の文．')).toBe('')
    expect(clean('## 見出し', '前の文．\n\n')).toBe('## 見出し')
    expect(clean('\n\n## 見出し', '前の文．')).toBe('\n\n## 見出し')
  })

  it('drops what already follows the cursor', () => {
    expect(clean('次の文．', '前の文．', '\n\n次の文．その次．')).toBe('')
  })

  it.each(['', ' ', '\n\n', '</before>'])('has nothing for %j', (text) => {
    expect(clean(text)).toBe('')
  })
})

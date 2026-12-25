/** The text on both sides of the cursor */
export type CursorContext = { before: string; after: string }

const SYSTEM_PROMPT = `あなたは日本語の技術ブログのエディタに組み込まれた入力補完です。
<after>はカーソルより後ろ、<before>はカーソルより前の本文です。<before>の最後の文字の直後に挿入する文字列だけを出力します。

- 文の途中なら、その文の残りから書き始める。<before>の語句を繰り返さない。
- <before>が句点や改行で終わっていれば、次の新しい一文を書く。句読点から書き始めない。
- 一文の終わりで止める。箇条書きの途中なら一項目だけ。
- 句読点（「，．」か「、。」）と文末（です・ますか、だ・であるか）は<before>の直近の文に合わせる。
- <after>が空でなければ、それに自然につながるようにし、<after>にある内容は書かない。
- 本文から分からない型番、数値、日付、URL、体験は作らない。
- 説明、前置き、引用符、タグは出力しない。`

const BEFORE_LENGTH = 1_200
const AFTER_LENGTH = 400

/** Keeps the end of the text, and the title and headings of the rest */
const shortenBefore = (before: string) => {
  if (before.length <= BEFORE_LENGTH) return before

  const start = before.length - BEFORE_LENGTH
  const paragraph = before.indexOf('\n\n', start)
  // The last paragraph alone may leave too little to go by
  const isLongEnough =
    paragraph !== -1 && before.length - paragraph > BEFORE_LENGTH / 4
  const cut = isLongEnough ? paragraph : start
  const outline = before
    .slice(0, cut)
    .split('\n')
    .filter((line) => /^(title:|#{1,6} )/.test(line))

  return [...outline, '(中略)', before.slice(cut)].join('\n')
}

// The model goes on from whatever comes last, so that has to be `before`
export const buildMessages = ({ before, after }: CursorContext) => [
  { role: 'system', content: SYSTEM_PROMPT },
  {
    role: 'user',
    content: `<after>${after.slice(0, AFTER_LENGTH)}</after>\n<before>${shortenBefore(before)}`,
  },
]

/** Uses either 「，．」 or 「、。」, whichever is the closest to the cursor */
const matchPunctuation = (text: string, before: string) => {
  const last = before.match(/[，．、。](?=[^，．、。]*$)/)?.[0]
  if (!last) return text
  return '，．'.includes(last)
    ? text.replaceAll('、', '，').replaceAll('。', '．')
    : text.replaceAll('，', '、').replaceAll('．', '。')
}

/** Reduces the reply to one sentence that fits at the cursor, or to nothing */
export const cleanSuggestion = (
  text: string,
  { before, after }: CursorContext,
): string => {
  const [untagged = ''] = matchPunctuation(text, before).split(
    /<\/?(?:before|after)>/,
  )
  const body = untagged.trimStart()
  const [line = ''] = body.split('\n')
  // Quoted sentences are only a part of the whole one
  const sentence = (
    line.match(/^.*?[。．！？](?![」』）])/)?.[0] ?? line
  ).trimEnd()
  if (!sentence || after.trimStart().startsWith(sentence)) return ''

  if (/^[、。，．]/.test(sentence) && /[、。，．\s]$/.test(before)) return ''

  if (before === '' || before.endsWith('\n')) return sentence

  const space = untagged.slice(0, untagged.length - body.length)
  const newlines = space.replaceAll(/[^\n]/g, '')
  if (newlines) return newlines + sentence
  if (/^#{1,6} /.test(sentence)) return ''

  const isBetweenWords = /[!-~]$/.test(before) && /^[!-~]/.test(sentence)
  return space && isBetweenWords ? ` ${sentence}` : sentence
}

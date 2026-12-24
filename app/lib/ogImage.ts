import { html } from 'hono/html'
import { getDatetime } from './getDatetime'
import { SITE_NAME } from './siteName'

export type OgPost = { title: string; date: number }

// Hiragana mostly continues the word before it, as in 変換|が|でき|る
const NEVER_FIRST = /^[\p{Pe}\p{Pf}\p{Po}\p{Script=Hiragana}\s]/u
const NEVER_LAST = /[\p{Ps}\p{Pi}\s]$/u

/** Where a line may end. takumi would break Japanese anywhere in a word */
export const splitWords = (title: string): string[] => {
  const words: string[] = []
  const segmenter = new Intl.Segmenter('ja', { granularity: 'word' })
  for (const { segment } of segmenter.segment(title)) {
    const previous = words.at(-1)
    if (
      previous !== undefined &&
      (NEVER_FIRST.test(segment) || NEVER_LAST.test(previous))
    ) {
      words[words.length - 1] = previous + segment
    } else {
      words.push(segment)
    }
  }
  return words
}

/** The image of the site itself has no date, and its title is the site name */
export const ogImageHtml = ({
  title,
  date,
  icon,
}: {
  title: string
  date?: number
  icon: string
}): string => {
  const words = splitWords(title).map((word) => html`${word}<wbr>`)
  const iconImage = html`<img src="${icon}" width="88" height="88">`

  return String(
    html`<div style="display:flex;flex-direction:column;justify-content:space-between;width:100%;height:100%;background:#fafafa;color:#171717;padding:72px 80px;font-family:'Noto Sans JP'">
<div style="font-size:68px;font-weight:700;line-height:1.35;word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${words}</div>
<div style="display:flex;align-items:center;justify-content:space-between;font-size:32px;color:#404040">${
      date === undefined
        ? iconImage
        : html`<div style="display:flex;align-items:center;gap:24px">${iconImage}<span>${SITE_NAME}</span></div><span>${getDatetime(date)}</span>`
    }</div>
</div>`,
  )
}

/** Every character in the image, to load only their part of the font */
export const ogImageText = ({
  title,
  date,
}: {
  title: string
  date?: number
}) => `${title}…${date === undefined ? '' : `${SITE_NAME}${getDatetime(date)}`}`

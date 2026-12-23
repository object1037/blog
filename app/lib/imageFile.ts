import * as v from 'valibot'

type imageFileName = `${string}-${string}-${number}:${number}.webp`

export const imageFileNameRegex = /^(.+)-([^:-]+)-(\d+):(\d+)\.webp$/

export const imageFileNameSchema = v.custom<imageFileName>((input) => {
  if (typeof input !== 'string') {
    return false
  }
  return imageFileNameRegex.test(input)
})

// encodeURI leaves these as is, but they would end the path or the Markdown link
const encodeRest = (char: string) =>
  `%${char.charCodeAt(0).toString(16).toUpperCase()}`

export const imageUrl = (fileName: string) =>
  `/images/${encodeURI(fileName).replace(/[()#?]/g, encodeRest)}`

export const imageMarkdown = (fileName: string) => `![](${imageUrl(fileName)})`

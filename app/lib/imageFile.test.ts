import { expect, test } from 'vitest'
import { imageMarkdown, imageUrl } from './imageFile'
import { markdownToParts } from './markdown'

const hash = '1QcSHQRnh493V4dIh4eXh1h4kJUI'

test('wraps the image URL in Markdown image syntax', () => {
  expect(imageMarkdown(`cat-${hash}-800:600.webp`)).toBe(
    `![](/images/cat-${hash}-800:600.webp)`,
  )
})

test.each(['my photo', 'shot (1', 'a#b?c', '100%', '猫'])(
  'keeps "%s" usable as a Markdown image and as a request path',
  (name) => {
    const file = `${name}-${hash}-800:600.webp`

    const {
      pathname,
      search,
      hash: fragment,
    } = new URL(imageUrl(file), 'http://localhost')
    expect(decodeURIComponent(pathname)).toBe(`/images/${file}`)
    expect(search + fragment).toBe('')

    const html = markdownToParts(imageMarkdown(file)).parts[0]?.html
    expect(html).toContain('width="800" height="600"')
    expect(html).toContain(`src="${imageUrl(file)}"`)
  },
)

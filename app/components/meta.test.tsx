import { expect, test } from 'vitest'
import { Meta } from './meta'

const url = 'https://blog.example.com/tags'

test('falls back to the image of the site, with an absolute URL', () => {
  const html = String(<Meta title="Tags" url={url} />)
  expect(html).toContain(
    'property="og:image" content="https://blog.example.com/og.png"',
  )
  expect(html).toContain('name="twitter:card" content="summary_large_image"')
})

test('uses the given image', () => {
  const image = 'https://example.com/a.png'
  const html = String(<Meta title="t" url={url} image={image} />)
  expect(html).toContain(`property="og:image" content="${image}"`)
})

test('names the site where the page has no title', () => {
  const html = String(<Meta title="" url={url} />)
  expect(html).toContain('property="og:title" content="ゆるふわインターネット"')
})

test('has no image on pages without a public URL', () => {
  expect(String(<Meta title="Login" />)).not.toContain('og:image')
})

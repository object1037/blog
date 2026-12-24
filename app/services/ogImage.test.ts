import { afterEach, describe, expect, it, vi } from 'vitest'
import { listPostImages, resolveOgImage, toOgPost } from './ogImage'

const ORIGIN = 'https://blog.example.com'

const resolve = async (head: () => Promise<unknown>, content = 'body') => {
  const headMock = vi.fn(head)
  const env = {
    BUCKET: { head: headMock } as unknown as R2Bucket,
    RP_ID: 'blog.example.com' as Cloudflare.Env['RP_ID'],
  }
  const post = { id: 7, date: 20250101, content }
  return { url: await resolveOgImage(env, post, ORIGIN), head: headMock }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('resolveOgImage', () => {
  it('prefers the image in the frontmatter', async () => {
    const { url, head } = await resolve(
      async () => ({ etag: '0123456789' }),
      '---\nimage: /images/a-hash-1:2.webp\n---\n',
    )
    expect(url).toBe(`${ORIGIN}/images/a-hash-1:2.webp`)
    expect(head).not.toHaveBeenCalled()
  })

  it('changes the URL together with the generated image', async () => {
    const { url, head } = await resolve(async () => ({ etag: '0123456789' }))
    expect(url).toBe(`${ORIGIN}/posts/20250101/og.png?v=01234567`)
    expect(head).toHaveBeenCalledExactlyOnceWith('og/blog.example.com/7.png')
  })

  it('uses the image of the site until one is generated', async () => {
    const { url } = await resolve(async () => null)
    expect(url).toBe(`${ORIGIN}/og.png`)
  })

  it('still shows the post when the bucket fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { url } = await resolve(async () => {
      throw new Error('unavailable')
    })
    expect(url).toBe(`${ORIGIN}/og.png`)
    expect(log).toHaveBeenCalledOnce()
  })
})

describe('listPostImages', () => {
  it('does not offer generated images for use in posts', async () => {
    const objects = [
      { key: 'og/blog.example.com/7.png' },
      { key: 'a-hash-1:2.webp' },
    ]
    const bucket = { list: async () => ({ objects }) } as unknown as R2Bucket
    expect(await listPostImages(bucket)).toEqual(['a-hash-1:2.webp'])
  })
})

describe('toOgPost', () => {
  it('generates images only for public posts without their own', () => {
    const post = { title: 'a', date: 20250101, public: true }
    expect(toOgPost(post)).toEqual({ title: 'a', date: 20250101 })
    expect(toOgPost({ ...post, public: false })).toBeNull()
    expect(toOgPost({ ...post, image: 'https://example.com/a.png' })).toBeNull()
  })
})

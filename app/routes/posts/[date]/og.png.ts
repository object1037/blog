import { vValidator } from '@hono/valibot-validator'
import { etag } from 'hono/etag'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { cacheable } from '../../../middlewares/cache'
import { requireAuth } from '../../../middlewares/requireAuth'
import { getPostByDate } from '../../../services/db'
import { ogImageKey } from '../../../services/ogImage'

const paramSchema = v.object({
  date: v.pipe(v.string(), v.transform(Number), v.number()),
})

const imageFileSchema = v.pipe(
  v.file(),
  v.mimeType(['image/png']),
  v.maxSize(1024 * 1024), // 1MB
)

// Does not purge the cache, as purges are limited to a few per minute. Request
// /api/purge-posts after the last image
export const PUT = createRoute(
  requireAuth,
  vValidator('param', paramSchema),
  vValidator('form', v.object({ file: imageFileSchema })),
  async (c) => {
    const { date } = c.req.valid('param')
    const { file } = c.req.valid('form')
    const post = await getPostByDate(c.env.DB, date)
    if (!post) {
      return c.notFound()
    }

    await c.env.BUCKET.put(ogImageKey(c.env.RP_ID, post.id), file, {
      httpMetadata: { contentType: 'image/png' },
    })
    return c.json({ success: true })
  },
)

export default createRoute(
  vValidator('param', paramSchema),
  cacheable({ tag: 'posts', browser: 'public, max-age=14400' }),
  etag(),
  async (c) => {
    const { date } = c.req.valid('param')
    const post = await getPostByDate(c.env.DB, date)
    const object =
      post && (await c.env.BUCKET.get(ogImageKey(c.env.RP_ID, post.id)))
    if (!object) {
      return c.notFound()
    }

    return c.body(object.body, 200, {
      'Content-Type': 'image/png',
      ETag: object.httpEtag,
    })
  },
)

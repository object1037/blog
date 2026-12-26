import { vValidator } from '@hono/valibot-validator'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { parseMarkdown } from '../../../lib/postFrontmatter'
import { requireAuth } from '../../../middlewares/requireAuth'
import { purgeCache } from '../../../services/cache'
import { deletePost, updatePost } from '../../../services/db'
import { deleteOgImage, toOgPost } from '../../../services/ogImage'

const paramSchema = v.object({
  id: v.pipe(v.string(), v.transform(Number), v.number()),
})

export const PUT = createRoute(
  requireAuth,
  vValidator('param', paramSchema),
  vValidator('form', v.object({ content: v.string() })),
  async (c) => {
    const { id } = c.req.valid('param')
    const { content } = c.req.valid('form')
    const result = parseMarkdown(content)
    if (!result.success) {
      return c.json({ errors: result.errors }, 400)
    }

    // The image is not in the database, but read from the content
    const { tags, image: _image, ...rest } = result.frontmatter
    const status = await updatePost(c.env.DB, id, { ...rest, content }, tags)
    if (status === 'not-found') {
      // HonoX replaces the body of 404 responses with the 404 page
      return c.json({ errors: ['This post has been deleted'] }, 410)
    }
    if (status === 'date-taken') {
      return c.json({ errors: ['Another post already has this date'] }, 409)
    }
    const ogPost = toOgPost(result.frontmatter)
    if (!ogPost) {
      await deleteOgImage(c.env, id)
    }
    await purgeCache(c, 'posts')

    return c.json({ date: rest.date, ogPost })
  },
)

export const DELETE = createRoute(
  requireAuth,
  vValidator('param', paramSchema),
  async (c) => {
    const { id } = c.req.valid('param')
    await deletePost(c.env.DB, id)
    await deleteOgImage(c.env, id)
    await purgeCache(c, 'posts')
    return c.body(null, 204)
  },
)

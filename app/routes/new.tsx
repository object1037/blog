import { vValidator } from '@hono/valibot-validator'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { EditPage, head } from '../components/editPage'
import { parseMarkdown } from '../lib/postFrontmatter'
import { requireAuth } from '../middlewares/requireAuth'
import { purgeCache } from '../services/cache'
import { createPost } from '../services/db'
import { listPostImages, toOgPost } from '../services/ogImage'

const template = `---
date: 
title: 
description: 
image: 
tags: []
public: false
---

`

export default createRoute(requireAuth, async (c) => {
  const images = await listPostImages(c.env.BUCKET)
  return c.render(
    <EditPage post={undefined} content={template} images={images} />,
    head,
  )
})

export const POST = createRoute(
  requireAuth,
  vValidator('form', v.object({ content: v.string() })),
  async (c) => {
    const { content } = c.req.valid('form')
    const result = parseMarkdown(content)

    if (!result.success) {
      return c.json({ errors: result.errors }, 400)
    }

    // The image is not in the database, but read from the content
    const { tags, image: _image, ...rest } = result.frontmatter

    const status = await createPost(c.env.DB, { ...rest, content }, tags)
    if (status === 'date-taken') {
      return c.json({ errors: ['Another post already has this date'] }, 409)
    }
    await purgeCache(c, 'posts')

    return c.json({ date: rest.date, ogPost: toOgPost(result.frontmatter) })
  },
)

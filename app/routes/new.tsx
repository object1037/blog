import { vValidator } from '@hono/valibot-validator'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { EditPage, head } from '../components/editPage'
import { requireAuth } from '../middlewares/requireAuth'
import { purgePostCache } from '../services/cache'
import { addPost } from '../services/db'
import { parseMarkdown } from '../services/markdown'

const template = `---
id: 
title: 
description: 
tags: []
public: false
---

`

export default createRoute(requireAuth, async (c) => {
  const { objects } = await c.env.BUCKET.list()
  return c.render(
    <EditPage
      id={undefined}
      content={template}
      images={objects.map((obj) => obj.key)}
    />,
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

    const { tags, ...rest } = result.frontmatter

    const post = {
      ...rest,
      content,
    }

    await addPost(c.env.DB, post, tags)
    await purgePostCache()

    return c.json({ id: post.id })
  },
)

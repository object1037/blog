import { etag } from 'hono/etag'
import { createRoute } from 'honox/factory'
import { atomFeed, FEED_TYPE } from '../lib/feed'
import { cacheable } from '../middlewares/cache'
import { getPublicPosts } from '../services/db'

export default createRoute(
  cacheable({ tag: 'posts', browser: 'no-cache' }),
  etag(),
  async (c) => {
    const posts = await getPublicPosts(c.env.DB, 20)
    return c.body(atomFeed(posts, new URL(c.req.url).origin), 200, {
      'Content-Type': `${FEED_TYPE}; charset=utf-8`,
    })
  },
)

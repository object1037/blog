import { vValidator } from '@hono/valibot-validator'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { Meta } from '../components/meta'
import { PostList } from '../components/postList'
import { getPageUrl } from '../lib/pageUrl'
import { cacheable } from '../middlewares/cache'
import { getPublicPosts } from '../services/db'

export default createRoute(
  cacheable({ tag: 'posts', browser: 'no-cache' }),
  vValidator(
    'query',
    v.object({
      cursor: v.exactOptional(
        v.pipe(v.string(), v.transform(Number), v.number()),
      ),
    }),
    (result, c) => (result.success ? undefined : c.redirect('/')),
  ),
  async (c) => {
    const { cursor } = c.req.valid('query')
    const pageSize = 10
    const posts = await getPublicPosts(c.env.DB, pageSize + 1, cursor)
    const hasMore = posts.length === pageSize + 1
    const isTop = cursor === undefined
    const url = getPageUrl(c.req.url)

    if (posts.length === 0 && cursor) {
      return c.redirect('/')
    }

    return c.render(
      <>
        <Meta
          title=""
          description="object1037 Blog"
          url={isTop ? url : `${url}?cursor=${cursor}`}
        />
        <PostList
          posts={posts.slice(0, pageSize)}
          hasMore={hasMore}
          isTop={isTop}
        />
      </>,
      { heading: 'Posts' },
    )
  },
)

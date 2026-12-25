import { accepts } from 'hono/accepts'
import { createRoute } from 'honox/factory'
import { PostPage } from '../../../components/postPage'
import { getPageUrl } from '../../../lib/pageUrl'
import { cacheable } from '../../../middlewares/cache'
import { dateParam } from '../../../middlewares/dateParam'
import { streamingRenderer } from '../../../middlewares/streamingRenderer'
import { getPostByDate } from '../../../services/db'

export default createRoute(
  dateParam,
  cacheable({ tag: 'posts', browser: 'no-cache' }),
  streamingRenderer,
  async (c) => {
    const { date } = c.req.valid('param')
    const post = await getPostByDate(c.env.DB, date)
    if (!post) {
      return c.notFound()
    }

    // Coding agents ask for Markdown. The cache has to keep both apart
    c.header('Vary', 'Accept')
    const type = accepts(c, {
      header: 'Accept',
      supports: ['text/html', 'text/markdown'],
      default: 'text/html',
    })
    if (type === 'text/markdown') {
      return c.body(post.content, 200, {
        'Content-Type': 'text/markdown; charset=utf-8',
      })
    }

    return c.render(
      <PostPage env={c.env} post={post} url={getPageUrl(c.req.url)} />,
      { heading: post.title },
    )
  },
)

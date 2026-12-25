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

    return c.render(
      <PostPage env={c.env} post={post} url={getPageUrl(c.req.url)} />,
      { heading: post.title },
    )
  },
)

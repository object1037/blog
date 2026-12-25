import { createRoute } from 'honox/factory'
import { Meta } from '../../components/meta'
import { PostList } from '../../components/postList'
import { getPageUrl } from '../../lib/pageUrl'
import { cacheable } from '../../middlewares/cache'
import { getPostsWithTag } from '../../services/db'

export default createRoute(
  cacheable({ tag: 'posts', browser: 'no-cache' }),
  async (c) => {
    const tag = c.req.param('tag')
    if (!tag) {
      return c.notFound()
    }
    const postsWithTag = await getPostsWithTag(c.env.DB, tag)

    if (postsWithTag.length === 0) {
      return c.notFound()
    }

    return c.render(
      <>
        <Meta
          title={`Tag: ${tag}`}
          description={`"${tag}"に関する記事一覧`}
          url={getPageUrl(c.req.url)}
        />
        <PostList posts={postsWithTag} />
      </>,
      { heading: `# ${tag}` },
    )
  },
)

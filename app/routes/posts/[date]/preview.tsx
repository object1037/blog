import { createRoute } from 'honox/factory'
import { Notice } from '../../../components/notice'
import { PostPage } from '../../../components/postPage'
import { parseMarkdown } from '../../../lib/postFrontmatter'
import { dateParam } from '../../../middlewares/dateParam'
import { requireAuth } from '../../../middlewares/requireAuth'
import { streamingRenderer } from '../../../middlewares/streamingRenderer'
import { getPostByDate } from '../../../services/db'

// Apart from the public page, whose responses are cached for everyone
export default createRoute(
  requireAuth,
  dateParam,
  streamingRenderer,
  async (c) => {
    const { date } = c.req.valid('param')
    const pagePath = `/posts/${date}`
    if (await getPostByDate(c.env.DB, date)) {
      return c.redirect(pagePath)
    }
    const post = await getPostByDate(c.env.DB, date, true)
    if (!post) {
      return c.notFound()
    }

    // The tags of private posts are only in their content
    const parsed = parseMarkdown(post.content)
    const tags = parsed.success ? parsed.frontmatter.tags : []

    return c.render(
      <>
        <Notice type="warn">
          <p>
            This post is private. Only you can see this preview.{' '}
            <a href={`${pagePath}/edit`}>Edit</a>
          </p>
        </Notice>
        <PostPage
          env={c.env}
          post={{ ...post, tags }}
          url={new URL(pagePath, c.req.url).href}
        />
      </>,
      { heading: post.title },
    )
  },
)

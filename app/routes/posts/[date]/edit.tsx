import { vValidator } from '@hono/valibot-validator'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { EditPage } from '../../../components/editPage'
import { requireAuth } from '../../../middlewares/requireAuth'
import { getPostByDate } from '../../../services/db'
import { listPostImages } from '../../../services/ogImage'

export default createRoute(
  requireAuth,
  vValidator(
    'param',
    v.object({
      date: v.pipe(v.string(), v.transform(Number), v.number()),
    }),
  ),
  async (c) => {
    const { date } = c.req.valid('param')
    const post = await getPostByDate(c.env.DB, date, true)
    if (!post) {
      return c.notFound()
    }
    const images = await listPostImages(c.env.BUCKET)

    return c.render(
      <EditPage
        post={{ id: post.id, date: post.date }}
        content={post.content}
        images={images}
      />,
      {
        heading: `Edit: ${post.title}`,
        isDashboard: true,
      },
    )
  },
)

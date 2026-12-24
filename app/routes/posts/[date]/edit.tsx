import { vValidator } from '@hono/valibot-validator'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { EditPage } from '../../../components/editPage'
import { requireAuth } from '../../../middlewares/requireAuth'
import { getPostByDate } from '../../../services/db'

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
    const { objects } = await c.env.BUCKET.list()

    return c.render(
      <EditPage
        post={{ id: post.id, date: post.date }}
        content={post.content}
        images={objects.map((obj) => obj.key)}
      />,
      {
        heading: `Edit: ${post.title}`,
        isDashboard: true,
      },
    )
  },
)

import { createRoute } from 'honox/factory'
import { EditPage } from '../../../components/editPage'
import { dateParam } from '../../../middlewares/dateParam'
import { requireAuth } from '../../../middlewares/requireAuth'
import { getPostByDate } from '../../../services/db'
import { listPostImages } from '../../../services/ogImage'

export default createRoute(requireAuth, dateParam, async (c) => {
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
})

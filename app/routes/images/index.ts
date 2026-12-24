import { createRoute } from 'honox/factory'
import { requireAuth } from '../../middlewares/requireAuth'
import { listPostImages } from '../../services/ogImage'

export default createRoute(requireAuth, async (c) => {
  return c.json({ images: await listPostImages(c.env.BUCKET) })
})

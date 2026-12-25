import { createRoute } from 'honox/factory'
import { requireAuth } from '../../middlewares/requireAuth'
import { purgeCache } from '../../services/cache'
import { deleteUnusedOgImages } from '../../services/ogImage'

export const DELETE = createRoute(requireAuth, async (c) => {
  const deleted = await deleteUnusedOgImages(c.env)
  if (deleted > 0) {
    await purgeCache(c, 'posts')
  }
  return c.body(null, 204)
})

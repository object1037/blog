import { createRoute } from 'honox/factory'
import { requireAuth } from '../../middlewares/requireAuth'
import { purgeCache } from '../../services/cache'

export const POST = createRoute(requireAuth, async (c) => {
  await purgeCache(c, 'posts')
  return c.body(null, 204)
})

import { vValidator } from '@hono/valibot-validator'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { requireAuth } from '../../middlewares/requireAuth'
import {
  getSelectedModel,
  isQuotaExceeded,
  predict,
} from '../../services/aiModel'

export const POST = createRoute(
  requireAuth,
  vValidator(
    'json',
    v.object({
      before: v.string(),
      after: v.string(),
    }),
  ),
  async (c) => {
    const selected = await getSelectedModel(c.env.KV)

    try {
      const { text, model } = await predict(
        c.env.AI,
        selected,
        c.req.valid('json'),
      )
      return c.json({
        response: text,
        unavailableModel: model === selected.name ? null : selected.name,
      })
    } catch (e) {
      if (!isQuotaExceeded(e)) throw e
      return c.json({ error: 'The daily allocation is used up' }, 429)
    }
  },
)

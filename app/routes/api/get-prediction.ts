import { vValidator } from '@hono/valibot-validator'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { requireAuth } from '../../middlewares/requireAuth'
import { getSelectedModel, predict } from '../../services/aiModel'

export const POST = createRoute(
  requireAuth,
  vValidator(
    'json',
    v.object({
      content: v.string(),
    }),
  ),
  async (c) => {
    const { content } = c.req.valid('json')
    const selected = await getSelectedModel(c.env.KV)
    const { text, model } = await predict(c.env.AI, selected, content)

    return c.json({
      response: text,
      unavailableModel: model === selected.name ? null : selected.name,
    })
  },
)

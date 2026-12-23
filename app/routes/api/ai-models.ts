import { vValidator } from '@hono/valibot-validator'
import { createRoute } from 'honox/factory'
import * as v from 'valibot'
import { requireAuth } from '../../middlewares/requireAuth'
import {
  getSelectedModel,
  listModels,
  saveSelectedModel,
} from '../../services/aiModel'

export default createRoute(requireAuth, async (c) => {
  const [selected, models] = await Promise.all([
    getSelectedModel(c.env.KV),
    // Suggestions keep working with the saved model without the list
    listModels(c.env.AI).catch((e) => {
      console.error('Failed to list AI models:', e)
      return []
    }),
  ])

  return c.json({ models, selected: selected.name })
})

export const PUT = createRoute(
  requireAuth,
  vValidator('json', v.object({ name: v.string() })),
  async (c) => {
    const { name } = c.req.valid('json')
    const models = await listModels(c.env.AI)
    const model = models.find((m) => m.name === name)
    if (!model) {
      return c.json({ error: 'Unknown model' }, 400)
    }
    await saveSelectedModel(c.env.KV, model)

    return c.json({ selected: model.name })
  },
)

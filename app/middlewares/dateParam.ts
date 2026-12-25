import { vValidator } from '@hono/valibot-validator'
import * as v from 'valibot'

/** Shows the 404 page for URLs like /posts/abc, which cannot be a post */
export const dateParam = vValidator(
  'param',
  v.object({
    date: v.pipe(v.string(), v.transform(Number), v.number()),
  }),
  (result, c) => (result.success ? undefined : c.notFound()),
)

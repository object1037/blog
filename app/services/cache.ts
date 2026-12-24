import type { Context } from 'hono'

export type CacheTag = 'posts' | 'images'

/** Drops the responses made by `cacheable` with this tag, in every location */
export const purgeCache = async (c: Context, tag: CacheTag): Promise<void> => {
  const { cache } = c.executionCtx as ExecutionContext
  try {
    const result = await cache?.purge({ tags: [tag] })
    if (result && !result.success)
      throw new Error(JSON.stringify(result.errors))
  } catch (e) {
    console.error(`Failed to purge ${tag}:`, e)
  }
}

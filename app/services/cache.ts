import type { Context } from 'hono'
import { PURGE_FAILED } from '../lib/purgeWarning'

/** Tags allow only printable ASCII without spaces, separated by commas */
export const imageTag = (fileName: string) =>
  `image-${encodeURIComponent(fileName)}`

/** Drops the responses made by `cacheable` with this tag, in every location */
export const purgeCache = async (c: Context, tag: string): Promise<void> => {
  const { cache } = c.executionCtx as ExecutionContext
  try {
    const result = await cache?.purge({ tags: [tag] })
    if (result && !result.success)
      throw new Error(JSON.stringify(result.errors))
  } catch (e) {
    console.error(`Failed to purge ${tag}:`, e)
    c.header(PURGE_FAILED, '1')
  }
}

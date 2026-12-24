import * as v from 'valibot'
import type { OgPost } from './ogImage'
import { warnIfNotPurged } from './purgeWarning'

const responseSchema = v.union([
  v.object({
    date: v.number(),
    ogPost: v.nullable(v.object({ title: v.string(), date: v.number() })),
  }),
  v.object({ errors: v.array(v.string()) }),
])

type SaveResult =
  | { success: true; date: number; ogPost: OgPost | null }
  | { success: false; errors: string[] }

/**
 * Creates a new post when `id` is omitted.
 * `ogPost` is what to draw if the post needs a generated image.
 */
export const savePost = async (
  content: string,
  id?: number,
): Promise<SaveResult> => {
  const body = new FormData()
  body.append('content', content)

  try {
    const res = await (id === undefined
      ? fetch('/new', { method: 'POST', body })
      : fetch(`/api/posts/${id}`, { method: 'PUT', body }))
    // requireAuth redirects to the login page
    if (res.redirected) {
      return {
        success: false,
        errors: ['Session expired. Log in from another tab and submit again'],
      }
    }
    warnIfNotPurged(res)
    const result = v.parse(responseSchema, await res.json())
    return 'date' in result
      ? { success: true, ...result }
      : { success: false, errors: result.errors }
  } catch (e) {
    console.error(e)
    return { success: false, errors: ['Failed to save the post'] }
  }
}

// Forms submit CRLF, while textareas always return LF
const normalizeNewlines = (s: string) => s.replaceAll('\r\n', '\n')

export const hasUnsavedChanges = (current: string, saved: string) =>
  normalizeNewlines(current) !== normalizeNewlines(saved)

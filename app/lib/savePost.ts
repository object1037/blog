import * as v from 'valibot'

const responseSchema = v.union([
  v.object({ id: v.number() }),
  v.object({ errors: v.array(v.string()) }),
])

type SaveResult =
  { success: true; id: number } | { success: false; errors: string[] }

export const savePost = async (content: string): Promise<SaveResult> => {
  const body = new FormData()
  body.append('content', content)

  try {
    const res = await fetch('/new', { method: 'POST', body })
    // requireAuth redirects to the login page
    if (res.redirected) {
      return {
        success: false,
        errors: ['Session expired. Log in from another tab and submit again'],
      }
    }
    const result = v.parse(responseSchema, await res.json())
    return 'id' in result
      ? { success: true, id: result.id }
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

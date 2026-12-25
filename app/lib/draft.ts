import * as v from 'valibot'
import { hasUnsavedChanges } from './savePost'

const draftSchema = v.object({
  content: v.string(),
  /** The saved version that was edited */
  base: v.string(),
  storedAt: v.number(),
})

export type Draft = v.InferOutput<typeof draftSchema> & {
  /** Whether another version was saved after these changes were made */
  isOutdated: boolean
}

const draftKey = (postId: number | undefined) => `draft:${postId ?? 'new'}`

export const clearDraft = (postId: number | undefined) => {
  try {
    localStorage.removeItem(draftKey(postId))
  } catch (e) {
    console.error(e)
  }
}

/** Keeps the unsaved changes in this browser. Returns false if it cannot */
export const storeDraft = (
  postId: number | undefined,
  content: string,
  saved: string,
  base = saved,
): boolean => {
  if (!hasUnsavedChanges(content, saved)) {
    clearDraft(postId)
    return true
  }
  try {
    const draft: v.InferOutput<typeof draftSchema> = {
      content,
      base,
      storedAt: Date.now(),
    }
    localStorage.setItem(draftKey(postId), JSON.stringify(draft))
    return true
  } catch (e) {
    console.error(e)
    return false
  }
}

export const loadDraft = (
  postId: number | undefined,
  saved: string,
): Draft | null => {
  try {
    const item = localStorage.getItem(draftKey(postId))
    if (item === null) return null
    const { content, base, storedAt } = v.parse(draftSchema, JSON.parse(item))
    if (!hasUnsavedChanges(content, saved)) return null
    const isOutdated = hasUnsavedChanges(base, saved)
    return { content, base, storedAt, isOutdated }
  } catch (e) {
    console.error(e)
    return null
  }
}

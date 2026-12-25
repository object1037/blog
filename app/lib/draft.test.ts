import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { clearDraft, loadDraft, storeDraft } from './draft'

const items = new Map<string, string>()
const storage = {
  getItem: (key: string) => items.get(key) ?? null,
  setItem: (key: string, value: string) => {
    items.set(key, value)
  },
  removeItem: (key: string) => {
    items.delete(key)
  },
}

beforeEach(() => {
  items.clear()
  vi.stubGlobal('localStorage', storage)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('returns the unsaved changes of the same post only', () => {
  vi.useFakeTimers({ now: 1000 })
  expect(storeDraft(7, 'edited', 'saved')).toBe(true)
  expect(storeDraft(undefined, 'new post', 'template')).toBe(true)

  expect(loadDraft(7, 'saved')).toEqual({
    content: 'edited',
    base: 'saved',
    storedAt: 1000,
    isOutdated: false,
  })
  expect(loadDraft(undefined, 'template')?.content).toBe('new post')
  expect(loadDraft(8, 'saved')).toBeNull()
})

test('keeps nothing once the changes are saved or undone', () => {
  storeDraft(7, 'edited', 'saved')
  // Textareas turn CRLF into LF
  expect(storeDraft(7, 'a\nb', 'a\r\nb')).toBe(true)
  expect(items.size).toBe(0)
})

test('tells when the post was saved elsewhere in the meantime', () => {
  storeDraft(7, 'edited', 'saved')
  expect(loadDraft(7, 'saved elsewhere')?.isOutdated).toBe(true)
  // Also when the restored draft is edited further
  storeDraft(7, 'edited more', 'saved elsewhere', 'saved')
  expect(loadDraft(7, 'saved elsewhere')?.isOutdated).toBe(true)
  storeDraft(7, 'edited', 'saved')
  // The same changes were saved
  expect(loadDraft(7, 'edited')).toBeNull()
})

test('forgets a draft', () => {
  storeDraft(7, 'edited', 'saved')
  clearDraft(7)
  expect(loadDraft(7, 'saved')).toBeNull()
})

test('ignores broken drafts', () => {
  for (const broken of ['{', '{"content":1}', 'null']) {
    storeDraft(7, 'edited', 'saved')
    for (const key of items.keys()) items.set(key, broken)
    expect(loadDraft(7, 'saved')).toBeNull()
  }
})

test('goes on without storage, but tells that nothing is stored', () => {
  const fail = () => {
    throw new DOMException('full', 'QuotaExceededError')
  }
  vi.stubGlobal('localStorage', {
    getItem: fail,
    setItem: fail,
    removeItem: fail,
  })
  expect(storeDraft(7, 'edited', 'saved')).toBe(false)
  expect(loadDraft(7, 'saved')).toBeNull()
  expect(() => clearDraft(7)).not.toThrow()
})

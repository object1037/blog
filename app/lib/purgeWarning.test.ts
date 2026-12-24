import { afterEach, expect, test, vi } from 'vitest'
import { PURGE_FAILED, warnIfNotPurged } from './purgeWarning'

afterEach(() => {
  vi.unstubAllGlobals()
})

test('warns only when the old version may still be served', () => {
  const alert = vi.fn()
  vi.stubGlobal('alert', alert)

  warnIfNotPurged(new Response())
  expect(alert).not.toHaveBeenCalled()

  warnIfNotPurged(new Response(null, { headers: { [PURGE_FAILED]: '1' } }))
  expect(alert).toHaveBeenCalledOnce()
})

import { describe, expect, it } from 'vitest'
import { getExpectedOrigin } from './expectedOrigin'

describe('getExpectedOrigin', () => {
  it('uses the request origin when the host is the RP ID', () => {
    expect(
      getExpectedOrigin(
        'https://blog.object1037.dev/api/verify-authentication',
        'blog.object1037.dev',
      ),
    ).toBe('https://blog.object1037.dev')
  })

  it('accepts any Preview host under the RP ID', () => {
    expect(
      getExpectedOrigin(
        'https://my-branch-blog.object1037.workers.dev/api/verify-authentication',
        'object1037.workers.dev',
      ),
    ).toBe('https://my-branch-blog.object1037.workers.dev')
  })

  it('keeps the port in local development', () => {
    expect(
      getExpectedOrigin(
        'http://localhost:5173/api/verify-authentication',
        'localhost',
      ),
    ).toBe('http://localhost:5173')
  })

  it.each([
    'https://evil.example.com/',
    'https://evilobject1037.workers.dev/',
    'https://object1037.workers.dev.example.com/',
    'http://my-branch-blog.object1037.workers.dev/',
  ])('falls back to the RP ID for %s', (url) => {
    expect(getExpectedOrigin(url, 'object1037.workers.dev')).toBe(
      'https://object1037.workers.dev',
    )
  })
})

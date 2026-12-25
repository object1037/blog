import { afterEach, expect, test, vi } from 'vitest'
import { canConvertToWebp, convertToWebp } from './webp.client'

// Browsers that cannot encode the requested type fall back to PNG
const mockBrowser = (encodedType: string) => {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        drawImage: () => {},
        reset: () => {},
        getImageData: (_x: number, _y: number, w: number, h: number) => ({
          data: new Uint8ClampedArray(w * h * 4).fill(255),
        }),
      }),
      toBlob: (callback: BlobCallback) =>
        callback(new Blob(['x'], { type: encodedType })),
      toDataURL: () => `data:${encodedType};base64,eA==`,
    }),
  })
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 200
      naturalHeight = 100
      onload = () => {}
      set src(_: string) {
        queueMicrotask(() => this.onload())
      }
    },
  )
}
const photo = new File(['x'], 'photo.jpg', { type: 'image/jpeg' })

afterEach(() => {
  vi.unstubAllGlobals()
})

test('converts an image to WebP', async () => {
  mockBrowser('image/webp')
  const webp = await convertToWebp(photo)
  expect(webp?.type).toBe('image/webp')
  expect(webp?.name).toMatch(/^photo-.+-200:100\.webp$/)
})

test('fails rather than pass off another type as WebP', async () => {
  mockBrowser('image/png')
  await expect(convertToWebp(photo)).rejects.toThrow('WebP')
})

test.each([
  ['image/webp', true],
  ['image/png', false],
])('tells whether the browser encodes WebP: %s', (type, expected) => {
  mockBrowser(type)
  expect(canConvertToWebp()).toBe(expected)
})

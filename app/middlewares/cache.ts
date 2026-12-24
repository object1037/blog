import type { Context, Env } from 'hono'
import { createMiddleware } from 'hono/factory'
import { getExpectedOrigin } from '../lib/expectedOrigin'

/**
 * Workers Cache keeps responses without Cache-Control for two hours and serves
 * them to everyone, whatever their cookies. Only `cacheable` may allow that.
 */
export const noStoreByDefault = createMiddleware(async (c, next) => {
  await next()
  if (!c.res.headers.has('Cache-Control')) {
    c.header('Cache-Control', 'private, no-store')
  }
})

/**
 * Lets Workers Cache keep the response for a day, or until `purgeCache`.
 * `browser` is the Cache-Control for browsers, which cannot be purged.
 * Put it before `etag`: the headers of a 304 replace those in the cache.
 */
export const cacheable = ({
  tag,
  browser,
}: {
  tag: string | ((c: Context) => string)
  browser: string
}) =>
  createMiddleware<Env>(async (c, next) => {
    await next()
    // The cache is shared by all hosts of the Worker, but pages contain their URL
    const { origin } = new URL(c.req.url)
    const isMainHost = getExpectedOrigin(c.req.url, c.env.RP_ID) === origin
    if (![200, 304].includes(c.res.status) || !isMainHost) return

    c.header('Cache-Control', browser)
    c.header('Cloudflare-CDN-Cache-Control', 'public, max-age=86400')
    c.header('Cache-Tag', typeof tag === 'string' ? tag : tag(c))
  })

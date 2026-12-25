import type { Context, Env } from 'hono'
import {
  deleteCookie,
  getCookie,
  setCookie,
  setSignedCookie,
} from 'hono/cookie'
import * as v from 'valibot'

const sessionSchema = v.object({
  createdAt: v.number(),
  userAgent: v.string(),
})

// KV goes on listing deleted keys for a minute or more, so the browser remembers
// which sessions it has logged out until then
const LOGGED_OUT_COOKIE = 'loggedOut'
const LOGGED_OUT_MAX_AGE = 300 // 5 Minutes

const getLoggedOutIds = (c: Context<Env>) =>
  getCookie(c, LOGGED_OUT_COOKIE)?.split('.') ?? []

export type Session = Awaited<ReturnType<typeof getSessions>>[number]

export const createSession = async (c: Context<Env>) => {
  const sessionId = crypto.randomUUID()

  await Promise.all([
    setSignedCookie(c, 'sessionId', sessionId, c.env.SECRET, {
      httpOnly: true,
      secure: true,
      sameSite: 'Strict',
      maxAge: 86400, // 1 Day
    }),
    c.env.KV.put(`session:${sessionId}`, '', {
      expirationTtl: 86400,
      metadata: {
        createdAt: Date.now(),
        userAgent: c.req.header('User-Agent'),
      },
    }),
  ])
}

export const deleteSession = async (c: Context<Env>, id: string) => {
  const loggedOutSelf = c.get('sessionId') === id
  if (loggedOutSelf) {
    deleteCookie(c, 'sessionId', {
      secure: true,
    })
  }
  await c.env.KV.delete(`session:${id}`)
  setCookie(c, LOGGED_OUT_COOKIE, [...getLoggedOutIds(c), id].join('.'), {
    httpOnly: true,
    secure: true,
    sameSite: 'Strict',
    maxAge: LOGGED_OUT_MAX_AGE,
  })

  return { loggedOutSelf }
}

export const getSessions = async (c: Context<Env>) => {
  const { keys } = await c.env.KV.list({ prefix: 'session:' })
  const sessions: {
    id: string
    createdAt: number
    userAgent: string
  }[] = []
  keys.forEach((key) => {
    const result = v.safeParse(sessionSchema, key.metadata)
    if (result.success) {
      sessions.push({
        ...result.output,
        id: key.name.split(':')[1] ?? '',
      })
    }
  })

  const loggedOutIds = getLoggedOutIds(c)
  return sessions.filter(({ id }) => !loggedOutIds.includes(id))
}

import type { OgPost } from './ogImage'
import { warnIfNotPurged, warnNotPurged } from './purgeWarning'
import { send } from './send'

/** Returns the posts whose image could not be updated */
export const uploadOgImages = async (
  posts: OgPost[],
  render: (post: OgPost) => Promise<Blob>,
  onProgress?: (done: number) => void,
): Promise<OgPost[]> => {
  const failed: OgPost[] = []
  for (const [i, post] of posts.entries()) {
    try {
      const body = new FormData()
      body.append('file', await render(post), 'og.png')
      await send(`/posts/${post.date}/og.png`, { method: 'PUT', body })
    } catch (e) {
      console.error(e)
      failed.push(post)
    }
    onProgress?.(i + 1)
  }

  if (failed.length < posts.length) {
    try {
      warnIfNotPurged(await send('/api/purge-posts', { method: 'POST' }))
    } catch (e) {
      console.error(e)
      warnNotPurged()
    }
  }
  return failed
}

/** Also deletes the images that no post needs. Returns what went wrong */
export const updateOgImages = async (
  ...args: Parameters<typeof uploadOgImages>
): Promise<string[]> => {
  const errors: string[] = []
  const failed = await uploadOgImages(...args)
  if (failed.length > 0) {
    const list = failed.map(({ date, title }) => `${date} ${title}`)
    errors.push('Failed to generate the images of:', ...list)
  }

  try {
    warnIfNotPurged(await send('/api/unused-og-images', { method: 'DELETE' }))
  } catch (e) {
    console.error(e)
    errors.push('Failed to delete the unused images')
  }
  return errors
}

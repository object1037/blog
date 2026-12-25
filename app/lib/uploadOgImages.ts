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

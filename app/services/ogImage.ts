import type { OgPost } from '../lib/ogImage'
import { getPostImage } from '../lib/postImage'
import { getOgPosts } from './db'

const PREFIX = 'og/'

// Production and previews share the bucket, but not the posts
const ogImagePrefix = (rpId: string) => `${PREFIX}${rpId}/`

export const ogImageKey = (rpId: string, postId: number) =>
  `${ogImagePrefix(rpId)}${postId}.png`

/** What to draw for the post, or null if it needs no generated image */
export const toOgPost = ({
  title,
  date,
  public: isPublic,
  image,
}: {
  title: string
  date: number
  public: boolean
  image?: string | undefined
}): OgPost | null => (isPublic && !image ? { title, date } : null)

/** The absolute URL of the image to show in link previews of the post */
export const resolveOgImage = async (
  env: Pick<Cloudflare.Env, 'BUCKET' | 'RP_ID'>,
  post: { id: number; date: number; content: string },
  origin: string,
): Promise<string> => {
  const ownImage = getPostImage(post.content)
  if (ownImage) return new URL(ownImage, origin).href

  try {
    const generated = await env.BUCKET.head(ogImageKey(env.RP_ID, post.id))
    if (generated) {
      // Other sites keep images by URL, so a new image needs a new one
      const version = generated.etag.slice(0, 8)
      return `${origin}/posts/${post.date}/og.png?v=${version}`
    }
  } catch (e) {
    console.error('Failed to look up the OGP image:', e)
  }
  return `${origin}/og.png`
}

/** For posts that no longer refer to their generated image */
export const deleteOgImage = async (
  env: Pick<Cloudflare.Env, 'BUCKET' | 'RP_ID'>,
  postId: number,
): Promise<void> => {
  try {
    await env.BUCKET.delete(ogImageKey(env.RP_ID, postId))
  } catch (e) {
    // It only takes up space
    console.error('Failed to delete the OGP image:', e)
  }
}

/** Returns how many images it has deleted */
export const deleteUnusedOgImages = async (
  env: Pick<Cloudflare.Env, 'BUCKET' | 'DB' | 'RP_ID'>,
): Promise<number> => {
  // List the images first. Posts are saved before their image is, so none of
  // these can belong to a post that is missing below
  const { objects } = await env.BUCKET.list({
    prefix: ogImagePrefix(env.RP_ID),
  })
  const posts = await getOgPosts(env.DB)
  const used = new Set(posts.map(({ id }) => ogImageKey(env.RP_ID, id)))

  const unused = objects.map(({ key }) => key).filter((key) => !used.has(key))
  if (unused.length > 0) {
    await env.BUCKET.delete(unused)
  }
  return unused.length
}

/** The file names of the uploaded images, without the generated ones */
export const listPostImages = async (bucket: R2Bucket): Promise<string[]> => {
  const { objects } = await bucket.list()
  return objects.map(({ key }) => key).filter((key) => !key.startsWith(PREFIX))
}

import { getPostImage } from '../lib/postImage'

const PREFIX = 'og/'

// Production and previews share the bucket, but not the posts
export const ogImageKey = (rpId: string, postId: number) =>
  `${PREFIX}${rpId}/${postId}.png`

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

/** The file names of the uploaded images, without the generated ones */
export const listPostImages = async (bucket: R2Bucket): Promise<string[]> => {
  const { objects } = await bucket.list()
  return objects.map(({ key }) => key).filter((key) => !key.startsWith(PREFIX))
}

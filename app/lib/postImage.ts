import * as v from 'valibot'
import { extractFrontmatter, parseYaml } from './frontmatter'
import { imageFileNameSchema, imageUrl } from './imageFile'

const IMAGE_PATH = '/images/'

/** Returns undefined unless it is an uploaded image or an https:// URL */
const normalizeImage = (input: unknown): string | undefined => {
  if (typeof input !== 'string') return
  // The dashboard copies images as Markdown
  const value = /^!\[.*\]\((\/images\/\S+)\)$/.exec(input)?.[1] ?? input

  if (!value.startsWith(IMAGE_PATH)) {
    const url = URL.parse(value)
    return url?.protocol === 'https:' ? url.href : undefined
  }
  try {
    const fileName = decodeURIComponent(value.slice(IMAGE_PATH.length))
    return v.is(imageFileNameSchema, fileName) ? imageUrl(fileName) : undefined
  } catch {
    return
  }
}

// parseYaml reads a key without a value as an empty list
const isUnset = (input: unknown) =>
  input === undefined ||
  input === '' ||
  (Array.isArray(input) && input.length === 0)

/** The `image` of the frontmatter, as a path or a URL */
export const postImageSchema = v.pipe(
  v.unknown(),
  v.rawTransform(({ dataset, addIssue, NEVER }): string | undefined => {
    if (isUnset(dataset.value)) return undefined
    const image = normalizeImage(dataset.value)
    if (image === undefined) {
      addIssue({
        message: 'image must be an uploaded image or an https:// URL',
      })
      return NEVER
    }
    return image
  }),
)

export const getPostImage = (markdown: string): string | undefined => {
  const { image } = parseYaml(extractFrontmatter(markdown).frontmatter)
  const result = v.safeParse(postImageSchema, image)
  return result.success ? result.output : undefined
}

import * as v from 'valibot'
import { extractFrontmatter, parseYaml } from './frontmatter'
import { postImageSchema } from './postImage'

const DATE_FORMAT_ERROR = 'Must be an 8-digit date like 20250101'
const TEXT_ERROR = 'Must be text, or "" to leave it empty'

const frontmatterSchema = v.object({
  date: v.pipe(
    v.number(DATE_FORMAT_ERROR),
    v.integer(),
    v.custom((input) => {
      if (typeof input !== 'number') {
        return false
      }
      const str = input.toString()
      return /^\d{8}$/.test(str)
    }, DATE_FORMAT_ERROR),
    v.custom((input) => {
      if (typeof input !== 'number') {
        return false
      }
      const str = input.toString()
      const y = Number(str.slice(0, 4))
      const m = Number(str.slice(4, 6)) - 1 // JS months are 0-based
      const d = Number(str.slice(6, 8))
      const date = new Date(y, m, d)

      return (
        date.getFullYear() === y &&
        date.getMonth() === m &&
        date.getDate() === d
      )
    }, 'Invalid date'),
  ),
  title: v.string(TEXT_ERROR),
  description: v.string(TEXT_ERROR),
  public: v.boolean('Must be true or false'),
  tags: v.array(v.string(), 'Must be a list like [a, b]'),
  image: v.optional(postImageSchema),
})

export type FrontMatter = v.InferOutput<typeof frontmatterSchema>

const parseFrontmatter = v.pipe(
  v.string(),
  v.transform((input) => parseYaml(input)),
  v.transform(({ date, public: isPublic, ...rest }) => {
    return {
      ...rest,
      date: Number(date),
      public: isPublic ?? false,
    }
  }),
  frontmatterSchema,
)

type ParsedResult =
  | { success: false; errors: string[] }
  | { success: true; frontmatter: FrontMatter }

export const parseMarkdown = (markdown: string): ParsedResult => {
  const { frontmatter } = extractFrontmatter(markdown)
  const result = v.safeParse(parseFrontmatter, frontmatter)
  if (!result.success) {
    return {
      success: false,
      errors: result.issues.map((issue) => {
        const field = v.getDotPath(issue)
        return field ? `${field}: ${issue.message}` : issue.message
      }),
    }
  }

  return {
    success: true,
    frontmatter: result.output,
  }
}

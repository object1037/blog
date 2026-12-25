import * as v from 'valibot'
import { extractFrontmatter } from '../lib/frontmatter'
import { type FrontMatter, parseFrontmatter } from './db'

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

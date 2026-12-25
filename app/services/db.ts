import { and, asc, count, desc, eq, gt, inArray, lt } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import * as v from 'valibot'
import { parseYaml } from '../lib/frontmatter'
import type { OgPost } from '../lib/ogImage'
import { getPostImage, postImageSchema } from '../lib/postImage'
import * as schema from '../lib/schema'

const { posts, postsToTags } = schema

export type Post = NonNullable<Awaited<ReturnType<typeof getPostByDate>>>
export type Posts = Array<
  Awaited<ReturnType<typeof getPublicPosts>>[number] & {
    public?: boolean
  }
>
export type AdjacentPosts = Awaited<ReturnType<typeof getAdjacentPosts>>
export type Tags = NonNullable<Awaited<ReturnType<typeof getTags>>>
export type FrontMatter = Omit<Post, 'id' | 'content'> & {
  public: boolean
  image?: string | undefined
}
export type PostInput = Omit<FrontMatter, 'tags' | 'image'> & {
  content: string
}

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

export const parseFrontmatter = v.pipe(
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
) satisfies v.GenericSchema<string, FrontMatter>

export const getPostByDate = async (
  db_binding: D1Database,
  date: number,
  allowPrivate: boolean = false,
) => {
  const db = drizzle(db_binding, { schema })
  const result = await db.query.posts.findFirst({
    where: and(
      eq(posts.date, date),
      allowPrivate ? undefined : eq(posts.public, true),
    ),
    columns: {
      public: false,
    },
    with: {
      postsToTags: {
        columns: {
          tagName: true,
        },
      },
    },
  })

  if (!result) {
    return undefined
  }

  const { postsToTags, ...rest } = result
  return {
    ...rest,
    tags: postsToTags.map((pt) => pt.tagName),
  }
}

export const getPublicPosts = async (
  db_binding: D1Database,
  pageSize = 5,
  cursor?: number,
) => {
  const db = drizzle(db_binding, { schema })
  const results = await db
    .select({
      date: posts.date,
      title: posts.title,
      description: posts.description,
    })
    .from(posts)
    .where(
      and(eq(posts.public, true), cursor ? lt(posts.date, cursor) : undefined),
    )
    .limit(pageSize)
    .orderBy(desc(posts.date))

  return results
}

/** The public posts right before and after the date */
export const getAdjacentPosts = async (
  db_binding: D1Database,
  date: number,
) => {
  const db = drizzle(db_binding)
  const columns = { date: posts.date, title: posts.title }
  const [[older], [newer]] = await db.batch([
    db
      .select(columns)
      .from(posts)
      .where(and(eq(posts.public, true), lt(posts.date, date)))
      .orderBy(desc(posts.date))
      .limit(1),
    db
      .select(columns)
      .from(posts)
      .where(and(eq(posts.public, true), gt(posts.date, date)))
      .orderBy(asc(posts.date))
      .limit(1),
  ])

  return { older, newer }
}

export const getAllPosts = async (db_binding: D1Database) => {
  const db = drizzle(db_binding, { schema })
  const results = await db
    .select({
      date: posts.date,
      title: posts.title,
      description: posts.description,
      public: posts.public,
    })
    .from(posts)
    .orderBy(desc(posts.date))

  return results
}

/** The public posts that do not bring their own image */
export const getOgPosts = async (
  db_binding: D1Database,
): Promise<(OgPost & { id: number })[]> => {
  const results = await drizzle(db_binding)
    .select({
      id: posts.id,
      title: posts.title,
      date: posts.date,
      content: posts.content,
    })
    .from(posts)
    .where(eq(posts.public, true))
    .orderBy(desc(posts.date))

  return results
    .filter(({ content }) => !getPostImage(content))
    .map(({ id, title, date }) => ({ id, title, date }))
}

// Private posts have no tags in the database
const insertTagQueries = (
  db: ReturnType<typeof drizzle>,
  postId: number,
  post: PostInput,
  tags: string[],
) =>
  post.public && tags.length > 0
    ? [
        db
          .insert(postsToTags)
          .values(tags.map((tagName) => ({ postId, tagName })))
          .onConflictDoNothing(),
      ]
    : []

const findIdByDate = async (db_binding: D1Database, date: number) => {
  const [found] = await drizzle(db_binding)
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.date, date))
  return found?.id
}

export const createPost = async (
  db_binding: D1Database,
  post: PostInput,
  tags: string[],
): Promise<'saved' | 'date-taken'> => {
  if ((await findIdByDate(db_binding, post.date)) !== undefined) {
    return 'date-taken'
  }

  const db = drizzle(db_binding)
  // SQLite would reuse the id of a deleted post, which may still be open in an
  // editor that would then overwrite the new one
  const id = Math.floor(Math.random() * Number.MAX_SAFE_INTEGER)
  await db.batch([
    db.insert(posts).values({ ...post, id }),
    ...insertTagQueries(db, id, post, tags),
  ])

  return 'saved'
}

export const updatePost = async (
  db_binding: D1Database,
  id: number,
  post: PostInput,
  tags: string[],
): Promise<'saved' | 'date-taken' | 'not-found'> => {
  const db = drizzle(db_binding)
  const [current] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.id, id))
  if (!current) {
    return 'not-found'
  }
  const sameDateId = await findIdByDate(db_binding, post.date)
  if (sameDateId !== undefined && sameDateId !== id) {
    return 'date-taken'
  }

  await db.batch([
    db.update(posts).set(post).where(eq(posts.id, id)),
    db.delete(postsToTags).where(eq(postsToTags.postId, id)),
    ...insertTagQueries(db, id, post, tags),
  ])

  return 'saved'
}

export const deletePost = async (db_binding: D1Database, id: number) => {
  const db = drizzle(db_binding)

  const results = await db.delete(posts).where(eq(posts.id, id))

  return results
}

export const getTags = async (db_binding: D1Database) => {
  const db = drizzle(db_binding, { schema })
  const results = await db
    .select({
      name: postsToTags.tagName,
      count: count(),
    })
    .from(postsToTags)
    .innerJoin(posts, eq(postsToTags.postId, posts.id))
    .where(eq(posts.public, true))
    .groupBy(postsToTags.tagName)
    .orderBy(desc(count()))

  return results
}

export const getPostsWithTag = async (
  db_binding: D1Database,
  tag: string,
): Promise<Posts> => {
  const db = drizzle(db_binding, { schema })
  const posts = schema.posts
  const postsToTags = schema.postsToTags

  const postIdQuery = db
    .select({ postId: postsToTags.postId })
    .from(postsToTags)
    .where(eq(postsToTags.tagName, tag))

  const results = await db
    .select({
      date: posts.date,
      title: posts.title,
      description: posts.description,
    })
    .from(posts)
    .where(and(eq(posts.public, true), inArray(posts.id, postIdQuery)))
    .orderBy(desc(posts.date))

  return results
}

import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  createPost,
  deletePost,
  getAdjacentPosts,
  getAllPosts,
  getOgPosts,
  getPostByDate,
  getPostsWithTag,
  getPublicPosts,
  getTags,
  updatePost,
} from './db'

const collectSql = () => {
  const seen: string[] = []
  const stmt = {
    bind: (..._params: unknown[]) => ({
      all: async () => ({ results: [] }),
      run: async () => ({}),
      first: async () => null,
      raw: async () => [],
    }),
  }
  const fakeDb = {
    prepare: (sql: string) => {
      seen.push(sql)
      return stmt
    },
    batch: async () => [],
    exec: async () => ({}),
  } as unknown as D1Database
  return { fakeDb, seen }
}

describe('getPostsWithTag', () => {
  it('scopes tag listings to public posts', async () => {
    const { fakeDb, seen } = collectSql()

    await getPostsWithTag(fakeDb, 'tech')

    const sql = seen.join('\n')
    expect(sql).toMatch(/"posts"\."public" = \?/)
  })
})

describe('getTags', () => {
  it('counts only tags of public posts', async () => {
    const { fakeDb, seen } = collectSql()

    await getTags(fakeDb)

    const sql = seen.join('\n')
    expect(sql).toMatch(/inner join "posts"/)
    expect(sql).toMatch(/"posts"\."public" = \?/)
  })
})

const OLD_SCHEMA = `
  CREATE TABLE posts (
    id integer PRIMARY KEY NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    public integer NOT NULL,
    content text NOT NULL
  );
  CREATE TABLE posts_to_tags (
    post_id integer NOT NULL,
    tag_name text NOT NULL,
    PRIMARY KEY(post_id, tag_name),
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE cascade
  );
`
const migration = readFileSync(
  new URL('../../migrations/2026-12-24-add-post-date.sql', import.meta.url),
  'utf8',
)

const createStatement = (
  sqlite: DatabaseSync,
  sql: string,
  params: SQLInputValue[] = [],
) => {
  const run = (asArrays: boolean) => {
    const statement = sqlite.prepare(sql)
    statement.setReturnArrays(asArrays)
    return statement.all(...params)
  }
  return {
    bind: (...bound: SQLInputValue[]) => createStatement(sqlite, sql, bound),
    all: async () => ({ results: run(false) }),
    run: async () => ({ results: run(false) }),
    raw: async () => run(true),
    execute: () => ({ results: run(false) }),
  }
}

const toD1 = (sqlite: DatabaseSync) =>
  ({
    prepare: (sql: string) => createStatement(sqlite, sql),
    batch: async (statements: ReturnType<typeof createStatement>[]) => {
      sqlite.exec('BEGIN')
      try {
        const results = statements.map((statement) => statement.execute())
        sqlite.exec('COMMIT')
        return results
      } catch (e) {
        sqlite.exec('ROLLBACK')
        throw e
      }
    },
  }) as unknown as D1Database

const post = (date: number, title: string, isPublic = true) => ({
  date,
  title,
  description: '',
  public: isPublic,
  content: title,
})

describe('saving posts', () => {
  let db: D1Database
  const idOf = async (date: number) => {
    const found = await getPostByDate(db, date, true)
    if (!found) throw new Error(`No post on ${date}`)
    return found.id
  }

  beforeEach(() => {
    const sqlite = new DatabaseSync(':memory:')
    sqlite.exec(OLD_SCHEMA)
    sqlite.exec(migration)
    db = toD1(sqlite)
  })

  it('moves the post when its date changes', async () => {
    await createPost(db, post(20250101, 'a'), ['x', 'y'])
    const id = await idOf(20250101)

    expect(await updatePost(db, id, post(20250202, 'a2'), ['y', 'z'])).toBe(
      'saved',
    )

    expect(await getAllPosts(db)).toHaveLength(1)
    expect(await getPostByDate(db, 20250101)).toBeUndefined()
    expect(await getPostByDate(db, 20250202)).toEqual({
      id,
      date: 20250202,
      title: 'a2',
      description: '',
      content: 'a2',
      tags: ['y', 'z'],
    })
  })

  it('never overwrites another post on the same date', async () => {
    await createPost(db, post(20250101, 'a', false), [])
    await createPost(db, post(20250202, 'b'), ['x'])
    const before = await getAllPosts(db)

    expect(await createPost(db, post(20250101, 'c'), ['y'])).toBe('date-taken')
    expect(
      await updatePost(db, await idOf(20250202), post(20250101, 'c'), ['y']),
    ).toBe('date-taken')

    expect(await getAllPosts(db)).toEqual(before)
    expect((await getPostByDate(db, 20250202))?.tags).toEqual(['x'])
  })

  it('does not bring back a deleted post', async () => {
    expect(await updatePost(db, 1, post(20250101, 'a'), ['x'])).toBe(
      'not-found',
    )
    expect(await getAllPosts(db)).toEqual([])
  })

  it('never gives the id of a deleted post to a new one', async () => {
    await createPost(db, post(20250101, 'a'), [])
    const staleId = await idOf(20250101)
    await deletePost(db, staleId)
    await createPost(db, post(20250101, 'b'), ['x'])

    expect(await updatePost(db, staleId, post(20250101, 'a2'), [])).toBe(
      'not-found',
    )
    expect(await getPostByDate(db, 20250101)).toMatchObject({
      title: 'b',
      tags: ['x'],
    })
  })

  it('lists the public posts that need a generated image', async () => {
    const withImage = '---\nimage: https://example.com/a.png\n---\n'
    await createPost(db, post(20250101, 'a'), [])
    await createPost(db, post(20250102, 'private', false), [])
    await createPost(db, { ...post(20250103, 'own'), content: withImage }, [])
    await createPost(db, post(20250104, 'b'), [])

    expect(await getOgPosts(db)).toEqual([
      { id: await idOf(20250104), title: 'b', date: 20250104 },
      { id: await idOf(20250101), title: 'a', date: 20250101 },
    ])
  })

  it('finds the public posts before and after a date', async () => {
    await createPost(db, post(20250101, 'oldest'), [])
    await createPost(db, post(20250505, 'newest'), [])
    await createPost(db, post(20250202, 'older'), [])
    await createPost(db, post(20250303, 'private', false), [])
    await createPost(db, post(20250404, 'newer'), [])
    const older = { date: 20250202, title: 'older' }
    const newer = { date: 20250404, title: 'newer' }

    expect(await getAdjacentPosts(db, 20250303)).toEqual({ older, newer })
    expect(await getAdjacentPosts(db, 20250202)).toEqual({
      older: { date: 20250101, title: 'oldest' },
      newer,
    })
    expect(await getAdjacentPosts(db, 20250101)).toEqual({
      older: undefined,
      newer: older,
    })
    expect(await getAdjacentPosts(db, 20250505)).toEqual({
      older: newer,
      newer: undefined,
    })
  })

  it('keeps no tags for private posts', async () => {
    await createPost(db, post(20250101, 'a'), ['x'])
    const id = await idOf(20250101)

    await updatePost(db, id, post(20250101, 'a', false), ['x'])

    expect((await getPostByDate(db, 20250101, true))?.tags).toEqual([])
  })

  it('lists and pages posts by date, not by creation order', async () => {
    await createPost(db, post(20250303, 'c'), ['x'])
    await createPost(db, post(20250101, 'a'), ['x'])
    await createPost(db, post(20250202, 'b'), ['x'])
    const dates = (posts: { date: number }[]) => posts.map((p) => p.date)

    expect(dates(await getPublicPosts(db, 2))).toEqual([20250303, 20250202])
    expect(dates(await getPublicPosts(db, 2, 20250202))).toEqual([20250101])
    expect(dates(await getAllPosts(db))).toEqual([20250303, 20250202, 20250101])
    expect(dates(await getPostsWithTag(db, 'x'))).toEqual([
      20250303, 20250202, 20250101,
    ])
  })
})

describe('migration to post dates', () => {
  const migrate = (content: string) => {
    const sqlite = new DatabaseSync(':memory:')
    sqlite.exec(OLD_SCHEMA)
    sqlite
      .prepare("INSERT INTO posts VALUES (20250101, 't', '', 1, ?)")
      .run(content)
    sqlite.exec("INSERT INTO posts_to_tags VALUES (20250101, 'x')")
    sqlite.exec(migration)
    return toD1(sqlite)
  }

  it('keeps the id, URL and tags and renames only the frontmatter key', async () => {
    const body = '\r\n---\r\n\r\nid: 1\r\n'
    const db = migrate(`---\r\nid: 20250101\r\ntitle: t${body}`)

    expect(await getPostByDate(db, 20250101)).toMatchObject({
      id: 20250101,
      content: `---\r\ndate: 20250101\r\ntitle: t${body}`,
      tags: ['x'],
    })
  })

  it('leaves the body alone when the frontmatter has no id', async () => {
    const content = '---\ntitle: t\n---\n\nid: 1\n'
    const db = migrate(content)

    expect((await getPostByDate(db, 20250101))?.content).toBe(content)
  })
})

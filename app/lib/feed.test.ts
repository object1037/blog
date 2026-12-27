import { describe, expect, it } from 'vitest'
import { atomFeed } from './feed'

const origin = 'https://blog.example.com'
const post = { date: 20250102, title: 'Title', description: 'Description' }

describe('atomFeed', () => {
  it('has the posts with their URL and date', () => {
    const feed = atomFeed(
      [post, { ...post, date: 20241231, title: 'Older' }],
      origin,
    )
    expect(feed).toBe(`<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ja">
<title>ゆるふわインターネット</title>
<id>https://blog.example.com/</id>
<link rel="alternate" type="text/html" href="https://blog.example.com/"/>
<link rel="self" type="application/atom+xml" href="https://blog.example.com/feed.xml"/>
<updated>2025-01-02T00:00:00+09:00</updated>
<author><name>object1037</name></author>
<entry>
<title type="text">Title</title>
<id>https://blog.example.com/posts/20250102</id>
<link rel="alternate" type="text/html" href="https://blog.example.com/posts/20250102"/>
<published>2025-01-02T00:00:00+09:00</published>
<updated>2025-01-02T00:00:00+09:00</updated>
<summary type="text">Description</summary>
</entry>
<entry>
<title type="text">Older</title>
<id>https://blog.example.com/posts/20241231</id>
<link rel="alternate" type="text/html" href="https://blog.example.com/posts/20241231"/>
<published>2024-12-31T00:00:00+09:00</published>
<updated>2024-12-31T00:00:00+09:00</updated>
<summary type="text">Description</summary>
</entry>
</feed>
`)
  })

  it('escapes the texts', () => {
    const feed = atomFeed(
      [{ ...post, title: 'Array<T> & 日本語 😀', description: '<b>' }],
      origin,
    )
    expect(feed).toContain('>Array&lt;T&gt; &amp; 日本語 😀</title>')
    expect(feed).toContain('>&lt;b&gt;</summary>')
  })

  // A single one would make the whole feed unreadable
  it('drops characters that XML does not allow', () => {
    const title = 'a\u0008b\u000Bc\uFFFFd\te'
    expect(atomFeed([{ ...post, title }], origin)).toContain('>abcd\te</title>')
  })

  it('leaves out an empty description', () => {
    expect(atomFeed([{ ...post, description: '' }], origin)).not.toContain(
      '<summary',
    )
  })

  it('has a date even without posts', () => {
    const feed = atomFeed([], origin)
    expect(feed).toContain('<updated>1970-01-01T00:00:00+09:00</updated>')
    expect(feed).not.toContain('<entry>')
  })
})

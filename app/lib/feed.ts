import { escapeUTF8 } from 'entities'
import { getDatetime } from './getDatetime'
import { SITE_NAME } from './siteName'

export const FEED_PATH = '/feed.xml'
export const FEED_TYPE = 'application/atom+xml'

type FeedPost = { date: number; title: string; description: string }

/** Pasted text may have control characters, which XML does not allow at all */
const toXmlText = (text: string) =>
  escapeUTF8(text.replace(/[^\t\n\r\u0020-\uFFFD]/g, ''))

// Posts only have a day, and not when they were edited
const toTimestamp = (date: number) => `${getDatetime(date)}T00:00:00+09:00`

const toEntry = ({ date, title, description }: FeedPost, origin: string) => {
  const url = `${origin}/posts/${date}`
  const timestamp = toTimestamp(date)
  const summary = description
    ? `<summary type="text">${toXmlText(description)}</summary>\n`
    : ''

  return `<entry>
<title type="text">${toXmlText(title)}</title>
<id>${url}</id>
<link rel="alternate" type="text/html" href="${url}"/>
<published>${timestamp}</published>
<updated>${timestamp}</updated>
${summary}</entry>
`
}

/** An Atom feed of `posts`, which start with the newest */
export const atomFeed = (posts: FeedPost[], origin: string) =>
  `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ja">
<title>${toXmlText(SITE_NAME)}</title>
<id>${origin}/</id>
<link rel="alternate" type="text/html" href="${origin}/"/>
<link rel="self" type="${FEED_TYPE}" href="${origin}${FEED_PATH}"/>
<updated>${toTimestamp(posts[0]?.date ?? 19700101)}</updated>
<author><name>object1037</name></author>
${posts.map((post) => toEntry(post, origin)).join('')}</feed>
`

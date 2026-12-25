import { raw } from 'hono/html'
import { css } from '../../styled-system/css'
import { hstack } from '../../styled-system/patterns'
import { Highlight } from '../islands/highlight'
import { Share } from '../islands/share'
import { ToC } from '../islands/toc'
import { ToCMobile } from '../islands/tocMobile'
import { getDatetime, getYearsSince } from '../lib/getDatetime'
import { markdownToParts } from '../lib/markdown'
import { getAdjacentPosts, type Post } from '../services/db'
import { resolveOgImage } from '../services/ogImage'
import { LinkCard } from './linkCard'
import { Meta } from './meta'
import { PostNav } from './postNav'
import { TagList } from './tagList'

/** Everything below the title */
export const PostPage = async ({
  env,
  post,
  url,
}: {
  env: Pick<Cloudflare.Env, 'BUCKET' | 'DB' | 'RP_ID'>
  post: Post
  url: string
}) => {
  const parsed = markdownToParts(post.content)
  const [image, adjacent] = await Promise.all([
    resolveOgImage(env, post, new URL(url).origin),
    getAdjacentPosts(env.DB, post.date),
  ])

  const timeStyle = hstack({
    fontSize: 'sm',
    color: 'neutral.700',
    mb: '4',
  })
  const tocStyle = css({
    hideBelow: 'xl',
    position: 'fixed',
    fontSize: 'sm',
    overflowY: 'auto',
    width: '56',
    maxHeight: '[calc(100dvh - token(sizes.80))]',
    left: '[calc(50% + token(sizes.3xl) / 2 + token(spacing.4))]',
    top: '40',
    mb: '40',
  })
  const tocMobileStyle = css({
    hideFrom: 'xl',
    position: 'fixed',
    right: '[max(2rem, calc((100dvw - token(sizes.3xl)) / 2))]',
    bottom: '20',
    fontSize: 'sm',
  })

  const dateTime = getDatetime(post.date)
  const diffYears = getYearsSince(post.date, new Date())

  return (
    <>
      <Meta
        title={post.title}
        description={post.description}
        url={url}
        type="article"
        image={image}
      />
      <div class={timeStyle}>
        <time dateTime={dateTime}>{dateTime}</time>
        {diffYears >= 1 && (
          <span class={css({ fontSize: 'xs', fontWeight: 'light' })}>
            ({diffYears} year{diffYears > 1 ? 's' : ''} ago)
          </span>
        )}
      </div>
      <TagList tags={post.tags.map((tag) => ({ name: tag, count: 0 }))} />
      <div class="markdown_wrapper">
        {parsed.parts.map(({ html, link }) =>
          link ? <LinkCard link={link} skeleton={html} /> : raw(html),
        )}
      </div>
      <Share title={post.title} url={url} />
      <PostNav {...adjacent} />
      <aside class={tocStyle}>
        <ToC />
      </aside>
      <aside class={tocMobileStyle}>
        <ToCMobile />
      </aside>
      {parsed.hasCodeBlock && <Highlight />}
    </>
  )
}

import { ChevronFirst, ChevronRight } from 'lucide'
import { css } from '../../styled-system/css'
import { hstack, vstack } from '../../styled-system/patterns'
import type { Posts } from '../services/db'
import { LucideIcon } from './lucideIcon'
import { PostCard } from './postCard'

export const PostList = ({
  posts,
  hasMore = false,
  isTop = true,
  dash = false,
}: {
  posts: Posts
  hasMore?: boolean
  isTop?: boolean
  dash?: boolean
}) => {
  const lastDate = posts[posts.length - 1]?.date

  const buttonStyle = css({
    rounded: 'full',
    p: '2.5',
    fontSize: 'xl',
    transition: 'background',
    _hover: {
      bg: 'neutral.200',
    },
  })

  const showButton = hasMore || !isTop

  return (
    <>
      <div class={vstack({ gap: '6', mb: '8' })}>
        {posts.map((post) => (
          <article key={post.date} class={css({ w: 'full' })}>
            <PostCard post={post} dash={dash} />
          </article>
        ))}
      </div>
      {showButton && (
        <div class={hstack({ justify: 'space-around' })}>
          {hasMore ? (
            <a
              href={lastDate ? `/?cursor=${lastDate}` : '/'}
              class={buttonStyle}
            >
              <LucideIcon icon={ChevronRight} title="Next" />
            </a>
          ) : (
            <a href="/" class={buttonStyle}>
              <LucideIcon icon={ChevronFirst} title="Back to top" />
            </a>
          )}
        </div>
      )}
    </>
  )
}

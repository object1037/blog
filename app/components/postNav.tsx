import { ChevronLeft, ChevronRight } from 'lucide'
import { css, cx } from '../../styled-system/css'
import type { AdjacentPosts } from '../services/db'
import { LucideIcon } from './lucideIcon'

export const PostNav = ({ older, newer }: AdjacentPosts) => {
  if (!older && !newer) return null

  const navStyle = css({
    display: 'grid',
    gridTemplateColumns: { base: '1fr', sm: '1fr 1fr' },
    mb: '6',
    borderYWidth: '1px',
    borderColor: 'neutral.200',
  })
  const linkStyle = css({
    display: 'flex',
    alignItems: 'center',
    gap: '4',
    minW: '0',
    py: { base: '4', sm: '6' },
    transition: 'colors',
    _hover: {
      bg: 'neutral.200',
    },
  })
  // No padding on the side of the arrow, to align it with the rest of the page
  const olderStyle = css({
    pr: '4',
  })
  const newerStyle = css({
    pl: '4',
    gridColumnStart: { sm: '2' },
    justifyContent: 'space-between',
  })
  const dividerStyle = css({
    borderColor: 'neutral.200',
    borderTopWidth: { base: '1px', sm: '0' },
    borderLeftWidth: { sm: '1px' },
  })
  const iconStyle = css({
    flexShrink: '0',
    fontSize: 'xl',
    color: 'neutral.500',
    transition: 'transform',
  })
  // The icon has some space around the arrow itself. With this, the arrow is as
  // far from the edge of the background as the padding on the other side
  const olderIconStyle = css({
    _groupHover: { transform: 'translateX(0.5rem)' },
  })
  const newerIconStyle = css({
    _groupHover: { transform: 'translateX(-0.5rem)' },
  })
  const labelStyle = css({
    display: 'block',
    fontSize: 'xs',
    color: 'neutral.600',
    mb: '1',
  })
  const titleStyle = css({
    fontWeight: 'semibold',
    lineClamp: '2',
    overflowWrap: 'anywhere',
  })

  return (
    <nav class={navStyle} aria-label="前後の記事">
      {older && (
        <a
          href={`/posts/${older.date}`}
          rel="prev"
          class={cx('group', linkStyle, olderStyle)}
        >
          <LucideIcon
            icon={ChevronLeft}
            title=""
            aria-hidden="true"
            class={cx(iconStyle, olderIconStyle)}
          />
          <span>
            <span class={labelStyle}>前の記事</span>
            <span class={titleStyle}>{older.title}</span>
          </span>
        </a>
      )}
      {newer && (
        <a
          href={`/posts/${newer.date}`}
          rel="next"
          class={cx('group', linkStyle, newerStyle, older && dividerStyle)}
        >
          <span>
            <span class={labelStyle}>次の記事</span>
            <span class={titleStyle}>{newer.title}</span>
          </span>
          <LucideIcon
            icon={ChevronRight}
            title=""
            aria-hidden="true"
            class={cx(iconStyle, newerIconStyle)}
          />
        </a>
      )}
    </nav>
  )
}

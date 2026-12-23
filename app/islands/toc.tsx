import { useEffect, useState } from 'hono/jsx'
import { css, cx } from '../../styled-system/css'
import { getToC, type ToCEl } from '../lib/getToC.client'

export const ToCSub = ({
  toc,
  setOpen,
}: {
  toc: ToCEl[]
  setOpen?: ((open: boolean) => void) | undefined
}) => {
  const tocLinkStyle = css({
    display: 'inline-block',
    py: '1',
    pr: '6',
    color: 'neutral.700',
    w: 'full',
    borderLeftWidth: '1px',
    borderColor: 'neutral.300',
    '&:target-current': {
      borderColor: 'neutral.400',
      bg: 'neutral.100',
    },
    '&:target-after': {
      borderColor: 'neutral.200',
    },
  })
  const h2LinkStyle = css({
    fontWeight: 'medium',
    pl: '6',
  })
  const h3LinkStyle = css({
    pl: '10',
  })

  return (
    <ol>
      {toc.map((heading) => (
        <li key={heading.id}>
          <a
            href={`#${encodeURIComponent(heading.id)}`}
            class={cx(
              tocLinkStyle,
              heading.level === 2 ? h2LinkStyle : h3LinkStyle,
            )}
            onClick={() => setOpen?.(false)}
          >
            {heading.text}
          </a>
          {heading.children.length > 0 && (
            <ToCSub toc={heading.children} setOpen={setOpen} />
          )}
        </li>
      ))}
    </ol>
  )
}

export const ToC = () => {
  const [toc, setToC] = useState<ToCEl[]>([])

  useEffect(() => {
    setToC(getToC())
  }, [])

  const tocHeadingStyle = css({
    position: 'sticky',
    top: '0',
    pt: '4',
    px: '6',
    pb: '2',
    bg: 'neutral.50',
    fontWeight: 'semibold',
    borderLeftWidth: '1px',
    borderColor: 'neutral.300',
  })
  const navStyle = css({
    pb: '2',
    scrollTargetGroup: 'auto',
  })

  return (
    <nav class={navStyle}>
      <h5 className={tocHeadingStyle}>CONTENTS</h5>
      <ToCSub toc={toc} />
    </nav>
  )
}

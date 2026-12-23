import { useEffect, useState } from 'hono/jsx'
import { Menu, X } from 'lucide'
import { css, cx } from '../../styled-system/css'
import { LucideIcon } from '../components/lucideIcon'
import { getToC, type ToCEl } from '../lib/getToC.client'
import { ToCSub } from './toc'

export const ToCMobile = () => {
  const [open, setOpen] = useState(false)
  const [toc, setToC] = useState<ToCEl[]>([])

  useEffect(() => {
    setToC(getToC())
  }, [])

  const navStyle = css({
    position: 'absolute',
    bottom: '5',
    right: '5',
    w: '44',
    maxH: '[calc(100dvh - token(sizes.40))]',
    py: '4',
    borderWidth: '1px',
    borderColor: 'neutral.200',
    rounded: 'lg',
    bg: 'neutral.50',
    overflowY: 'auto',
    transitionProperty: 'transform',
    transitionDuration: 'faster',
    transitionTimingFunction: 'out',
    transformOrigin: 'bottom right',
    shadow: 'md',
    scrollTargetGroup: 'auto',
    _starting: {
      transform: 'scale(0.93)',
    },
  })
  const buttonStyle = css({
    position: 'relative',
    bg: 'neutral.900',
    color: 'neutral.50',
    rounded: 'full',
    w: '14',
    h: '14',
    p: '3.5',
    fontSize: '[1.75rem]',
    zIndex: '50',
    shadow: 'lg',
    cursor: 'pointer',
  })
  const iconStyle = css({
    position: 'absolute',
    left: '[50%]',
    top: '[50%]',
    transform: 'translate(-50%, -50%)',
  })
  const hideStyle = css({
    fontSize: '[0]',
  })

  return (
    <>
      {open && (
        <nav class={navStyle}>
          <ToCSub toc={toc} setOpen={setOpen} />
        </nav>
      )}
      <button type="button" onClick={() => setOpen(!open)} class={buttonStyle}>
        <LucideIcon
          icon={X}
          title="Close ToC"
          class={cx(iconStyle, !open && hideStyle)}
        />
        <LucideIcon
          icon={Menu}
          title="Open ToC"
          class={cx(iconStyle, open && hideStyle)}
        />
      </button>
    </>
  )
}

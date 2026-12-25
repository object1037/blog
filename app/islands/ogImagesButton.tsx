import { useState } from 'hono/jsx'
import { ImageSparkles } from 'lucide'
import { css, cx } from '../../styled-system/css'
import { LucideIcon } from '../components/lucideIcon'
import type { OgPost } from '../lib/ogImage'
import { renderOgImage } from '../lib/ogImage.client'
import { updateOgImages } from '../lib/uploadOgImages'

export const OgImagesButton = ({ posts }: { posts: OgPost[] }) => {
  const [done, setDone] = useState<number | null>(null)
  const [updated, setUpdated] = useState(false)
  const isRunning = done !== null

  const buttonStyle = css({
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    borderWidth: '1px',
    rounded: 'lg',
    p: '2',
    h: 'min',
    fontSize: 'xl',
    transition: 'colors',
    cursor: { base: 'pointer', _disabled: 'default' },
    color: { _disabled: 'neutral.500' },
  })
  const normalColor = css({
    borderColor: {
      base: 'neutral.200',
      _hover: { _enabled: 'neutral.400' },
    },
  })
  const updatedColor = css({
    bg: 'emerald.100',
    borderColor: 'emerald.300',
  })
  const progressStyle = css({
    fontSize: 'sm',
    lineHeight: 'none',
    fontVariantNumeric: 'tabular-nums',
  })

  const handleClick = async () => {
    setDone(0)
    const errors = await updateOgImages(posts, renderOgImage, setDone)
    setDone(null)
    if (errors.length > 0) {
      alert(errors.join('\n'))
      return
    }
    setUpdated(true)
    setTimeout(() => setUpdated(false), 1500)
  }

  return (
    <button
      type="button"
      disabled={isRunning}
      onClick={handleClick}
      class={cx(buttonStyle, updated ? updatedColor : normalColor)}
    >
      <LucideIcon icon={ImageSparkles} title="Update OGP images" />
      {isRunning && (
        <span class={progressStyle}>
          {done}/{posts.length}
        </span>
      )}
    </button>
  )
}

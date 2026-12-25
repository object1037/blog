import { useState } from 'hono/jsx'
import { Trash } from 'lucide'
import { css, cx } from '../../styled-system/css'
import { LucideIcon } from '../components/lucideIcon'
import { imageMarkdown, imageUrl } from '../lib/imageFile'
import { warnIfNotPurged } from '../lib/purgeWarning'
import { alertFailure, send } from '../lib/send'

export const ImageItem = ({
  image,
  deletable,
  onDelete,
}: {
  image: string
  deletable: boolean
  onDelete: () => void
}) => {
  const [copied, setCopied] = useState(false)

  const copyBStyle = css({
    display: 'block',
    w: 'full',
    aspectRatio: 'landscape',
    p: '1',
    cursor: 'copy',
    rounded: 'lg',
    borderWidth: '1px',
    transition: 'colors',
  })
  const imageStyle = css({
    w: 'full',
    h: 'full',
    objectFit: 'contain',
    rounded: 'sm',
  })
  const deleteBStyle = css({
    position: 'absolute',
    right: '2',
    top: '2',
    p: '2',
    rounded: 'sm',
    borderWidth: '1px',
    borderColor: 'red.500',
    color: 'red.500',
    bg: 'neutral.50',
    cursor: 'pointer',
    transition: 'colors',
    _hover: {
      color: 'neutral.50',
      bg: 'red.500',
    },
  })
  const normalColor = css({
    borderColor: 'neutral.200',
    bg: 'neutral.100',
    _hover: {
      borderColor: 'neutral.400',
    },
  })
  const copiedColor = css({
    bg: 'emerald.100',
    borderColor: 'emerald.300',
  })

  const handleCopy = async () => {
    await navigator.clipboard.writeText(imageMarkdown(image))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const handleDelete = async () => {
    if (!window.confirm(`Delete image ${image}?`)) {
      return
    }
    try {
      warnIfNotPurged(await send(imageUrl(image), { method: 'DELETE' }))
    } catch (e) {
      alertFailure('Failed to delete the image', e)
      return
    }
    onDelete()
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Copy ${image}`}
        onClick={handleCopy}
        class={cx(copyBStyle, copied ? copiedColor : normalColor)}
      >
        <img
          src={imageUrl(image)}
          alt=""
          loading="lazy"
          decoding="async"
          class={imageStyle}
        />
      </button>
      {deletable && (
        <button type="button" onClick={handleDelete} class={deleteBStyle}>
          <LucideIcon icon={Trash} title="Delete" />
        </button>
      )}
    </>
  )
}

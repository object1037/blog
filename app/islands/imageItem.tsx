import { useState } from 'hono/jsx'
import { Trash } from 'lucide'
import { css, cx } from '../../styled-system/css'
import { LucideIcon } from '../components/lucideIcon'

export const ImageItem = ({
  image,
  setImages,
}: {
  image: string
  setImages: (u: (c: string[]) => string[]) => void
}) => {
  const [copied, setCopied] = useState(false)

  const copyBStyle = css({
    p: '2',
    pr: '8',
    w: 'full',
    textAlign: 'left',
    whiteSpace: 'pre',
    textOverflow: 'ellipsis',
    overflow: 'hidden',
    cursor: 'copy',
    rounded: 'lg',
    transition: 'background',
  })
  const deleteBStyle = css({
    position: 'absolute',
    right: '1',
    top: '1',
    p: '2',
    rounded: 'sm',
    bg: 'neutral.50',
    transition: 'background',
    _hover: {
      bg: 'red.200',
    },
  })
  const normalBg = css({
    _hover: {
      bg: 'neutral.200',
    },
  })
  const copiedBg = css({
    bg: 'emerald.100',
  })

  const handleCopy = async (image: string) => {
    await navigator.clipboard.writeText(`/images/${image}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const handleDelete = async (image: string) => {
    if (!window.confirm(`Delete image ${image}?`)) {
      return
    }
    const res = await fetch(`/images/${image}`, {
      method: 'DELETE',
    })
    if (!res.ok) {
      console.error('Failed to delete image')
    }
    setImages((prev) => prev?.filter((img) => img !== image))
  }

  return (
    <>
      <button
        type="button"
        onClick={() => handleCopy(image)}
        class={cx(copyBStyle, copied ? copiedBg : normalBg)}
      >
        {image}
      </button>
      <button
        type="button"
        onClick={() => handleDelete(image)}
        class={deleteBStyle}
      >
        <LucideIcon icon={Trash} title="Delete" />
      </button>
    </>
  )
}

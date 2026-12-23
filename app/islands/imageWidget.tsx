import { useState } from 'hono/jsx'
import { Upload } from 'lucide'
import { css, cx } from '../../styled-system/css'
import { LucideIcon } from '../components/lucideIcon'
import { convertToWebp } from '../lib/webp.client'
import { ImageFinder } from './imageFinder'

export const ImageWidget = ({ images: initImages }: { images: string[] }) => {
  const [images, setImages] = useState(initImages)
  const [copied, setCopied] = useState(false)

  const wrapperStyle = css({
    display: 'flex',
    gap: '3',
    justifyContent: 'space-between',
    alignItems: 'start',
  })
  const uploadButtonStyle = css({
    display: 'inline-block',
    fontSize: 'xl',
    p: '2.5',
    rounded: 'lg',
    borderWidth: '1px',
    cursor: 'pointer',
    transition: 'colors',
  })
  const normalColor = css({
    borderColor: 'neutral.200',
    _hover: {
      borderColor: 'neutral.400',
    },
  })
  const copiedColor = css({
    bg: 'emerald.100',
    borderColor: 'emerald.300',
  })
  const h2Style = css({
    fontSize: '2xl',
    fontWeight: 'bold',
    mb: '2',
  })

  const addImage = async (e: Event) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) {
      console.error('No file selected')
      return
    }

    const webp = await convertToWebp(file)
    if (!webp) {
      console.error('Failed to convert to WebP')
      return
    }

    const formData = new FormData()
    formData.append('file', webp)
    try {
      const res = await fetch(`/images/${webp.name}`, {
        method: 'PUT',
        body: formData,
      })
      if (!res.ok) {
        throw new Error('Failed to upload image')
      }
    } catch (e) {
      console.error(e)
    }

    setImages((prev) => [...prev, webp.name])
    await navigator.clipboard.writeText(`/images/${webp.name}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <h2 class={h2Style}>Image</h2>
      <div class={wrapperStyle}>
        <ImageFinder images={images} setImages={setImages} />
        <form>
          <label
            for="fileInput"
            class={cx(uploadButtonStyle, copied ? copiedColor : normalColor)}
          >
            <LucideIcon icon={Upload} title="Add image" />
          </label>
          <input
            name="file"
            id="fileInput"
            type="file"
            accept="image/png, image/jpeg, image/webp"
            onChange={addImage}
            hidden
          />
        </form>
      </div>
    </>
  )
}

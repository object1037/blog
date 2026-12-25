import { useEffect, useRef, useState } from 'hono/jsx'
import { Loader, Trash, Upload } from 'lucide'
import { css, cx } from '../../styled-system/css'
import { LucideIcon } from '../components/lucideIcon'
import { imageMarkdown, imageUrl } from '../lib/imageFile'
import { warnIfNotPurged } from '../lib/purgeWarning'
import { alertFailure, send } from '../lib/send'
import { canConvertToWebp, convertToWebp } from '../lib/webp.client'
import { ImageItem } from './imageItem'

export const ImageWidget = ({ images: initImages }: { images: string[] }) => {
  const [images, setImages] = useState(initImages)
  const [copied, setCopied] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  // Unknown until the browser runs this
  const [canUpload, setCanUpload] = useState<boolean | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => setCanUpload(canConvertToWebp()), [])

  const wrapperStyle = css({
    display: 'flex',
    gap: '2',
    alignItems: 'center',
    mb: '3',
  })
  const searchBoxStyle = css({
    flexGrow: '1',
    minW: '0',
    p: '2',
    rounded: 'lg',
    borderWidth: '1px',
    borderColor: 'neutral.200',
    transition: 'colors',
    _focusVisible: {
      outline: 'none',
      borderColor: 'neutral.400',
    },
  })
  const listStyle = css({
    display: 'grid',
    gridTemplateColumns: '[repeat(auto-fill, minmax(token(sizes.40), 1fr))]',
    gap: '2',
    maxH: 'md',
    overflow: 'auto',
  })
  const itemStyle = css({
    position: 'relative',
  })
  const buttonStyle = css({
    display: 'inline-block',
    fontSize: 'xl',
    p: '2.5',
    rounded: 'lg',
    borderWidth: '1px',
    cursor: { base: 'pointer', _disabled: 'default' },
    color: { _disabled: 'neutral.500' },
    transition: 'colors',
  })
  const normalColor = css({
    borderColor: {
      base: 'neutral.200',
      _hover: { _enabled: 'neutral.400' },
    },
  })
  const spinStyle = css({ animation: 'spin' })
  const copiedColor = css({
    bg: 'emerald.100',
    borderColor: 'emerald.300',
  })
  const deletingColor = css({
    bg: 'red.200',
    borderColor: 'red.300',
  })
  const h2Style = css({
    fontSize: '2xl',
    fontWeight: 'bold',
    mb: '2',
  })

  const addImage = async (e: Event) => {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) {
      console.error('No file selected')
      return
    }

    // Selecting the same file again would not be a change otherwise
    input.value = ''

    let name: string
    setIsUploading(true)
    try {
      const webp = await convertToWebp(file)
      if (!webp) throw new Error('Failed to convert to WebP')
      name = webp.name

      const body = new FormData()
      body.append('file', webp)
      warnIfNotPurged(await send(imageUrl(name), { method: 'PUT', body }))
    } catch (e) {
      alertFailure('Failed to upload the image', e)
      return
    } finally {
      setIsUploading(false)
    }

    setImages((prev) => [name, ...prev.filter((image) => image !== name)])
    await navigator.clipboard.writeText(imageMarkdown(name))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <h2 class={h2Style}>Image</h2>
      <div class={wrapperStyle}>
        <input
          type="search"
          name="search"
          placeholder="Search images"
          class={searchBoxStyle}
          value={searchTerm}
          onInput={(e) => setSearchTerm((e.target as HTMLInputElement).value)}
        />
        <button
          type="button"
          aria-pressed={isDeleting ? 'true' : 'false'}
          class={cx(buttonStyle, isDeleting ? deletingColor : normalColor)}
          onClick={() => setIsDeleting(!isDeleting)}
        >
          <LucideIcon icon={Trash} title="Toggle delete buttons" />
        </button>
        <form class={css({ display: 'flex' })}>
          <button
            type="button"
            disabled={!canUpload || isUploading}
            class={cx(buttonStyle, copied ? copiedColor : normalColor)}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploading ? (
              <LucideIcon icon={Loader} title="Uploading" class={spinStyle} />
            ) : (
              <LucideIcon
                icon={Upload}
                title={
                  canUpload === false
                    ? 'This browser cannot convert images to WebP'
                    : 'Add image'
                }
              />
            )}
          </button>
          <input
            ref={fileInputRef}
            name="file"
            type="file"
            accept="image/png, image/jpeg, image/webp"
            onChange={addImage}
            hidden
          />
        </form>
      </div>
      <ul class={listStyle}>
        {images
          .filter((image) =>
            image.toLowerCase().includes(searchTerm.toLowerCase()),
          )
          .map((image) => (
            <li key={image} class={itemStyle}>
              <ImageItem
                image={image}
                deletable={isDeleting}
                onDelete={() =>
                  setImages((prev) => prev.filter((img) => img !== image))
                }
              />
            </li>
          ))}
      </ul>
    </>
  )
}

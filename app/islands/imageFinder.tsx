import { useState } from 'hono/jsx'
import { css } from '../../styled-system/css'
import { ImageItem } from './imageItem'

export const ImageFinder = ({
  images,
  setImages,
}: {
  images: string[]
  setImages: (u: (c: string[]) => string[]) => void
}) => {
  const [searchTerm, setSearchTerm] = useState('')

  const wrapperStyle = css({
    flexGrow: '1',
    minW: '0',
  })
  const searchBoxStyle = css({
    p: '2',
    mb: '1',
    w: 'full',
    rounded: 'lg',
    borderWidth: '1px',
    borderColor: 'neutral.200',
    transition: 'colors',
    _focusVisible: {
      outline: 'none',
      borderColor: 'neutral.400',
    },
  })
  const searchResultStyle = css({
    maxH: '40',
    overflow: 'auto',
  })
  const itemStyle = css({
    position: 'relative',
  })

  return (
    <div class={wrapperStyle}>
      <input
        type="search"
        name="search"
        placeholder="Search images"
        class={searchBoxStyle}
        value={searchTerm}
        onInput={(e) => setSearchTerm((e.target as HTMLInputElement).value)}
      />
      <ul class={searchResultStyle}>
        {images
          .filter((image) =>
            image.toLowerCase().includes(searchTerm.toLowerCase()),
          )
          .map((image) => (
            <li key={image} class={itemStyle}>
              <ImageItem image={image} setImages={setImages} />
            </li>
          ))}
      </ul>
    </div>
  )
}

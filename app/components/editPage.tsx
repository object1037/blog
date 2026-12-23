import { css } from '../../styled-system/css'
import { DeletePostButton } from '../islands/deletePostButton'
import { Editor } from '../islands/editor'
import { ImageWidget } from '../islands/imageWidget'
import { Meta } from './meta'

export const head = {
  heading: 'New Post',
  isDashboard: true,
}

export const EditPage = ({
  id,
  content,
  errors,
  images,
}: {
  id: number | undefined
  content: string
  errors: string[]
  images: string[]
}) => {
  const containerStyle = css({
    position: 'relative',
    w: '[calc(100svw - 1.75rem)]',
    maxW: '6xl',
    left: '[50%]',
    transform: 'translateX(-50%)',
  })
  const errorStyle = css({ pl: '8', mb: '4', color: 'red.700' })
  const dangerZoneStyle = css({
    borderTopWidth: '1px',
    borderColor: 'neutral.200',
    my: '12',
    py: '6',
  })

  return (
    <>
      <Meta title="Edit Post" />
      <div class={containerStyle}>
        {errors.length > 0 && (
          <ul class={errorStyle}>
            {errors.map((error) => (
              <li key={error} class={css({ listStyleType: 'disc' })}>
                {error}
              </li>
            ))}
          </ul>
        )}
        <Editor initialValue={content} id={id} />
        <ImageWidget images={images} />
      </div>
      {id && (
        <div class={dangerZoneStyle}>
          <DeletePostButton id={id} />
        </div>
      )}
    </>
  )
}

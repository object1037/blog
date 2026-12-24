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
  images,
}: {
  id: number | undefined
  content: string
  images: string[]
}) => {
  const dangerZoneStyle = css({
    borderTopWidth: '1px',
    borderColor: 'neutral.200',
    my: '12',
    py: '6',
  })

  return (
    <>
      <Meta title="Edit Post" />
      <Editor initialValue={content} id={id} />
      <ImageWidget images={images} />
      {id && (
        <div class={dangerZoneStyle}>
          <DeletePostButton id={id} />
        </div>
      )}
    </>
  )
}

import { SITE_NAME } from '../lib/siteName'

export const Meta = ({
  title,
  description,
  url,
  type = 'website',
  image = url && new URL('/og.png', url).href,
}: {
  title: string
  description?: string
  url?: string
  type?: 'website' | 'article'
  /** Has to be absolute */
  image?: string | undefined
}) => {
  return (
    <>
      <title>{title === '' ? SITE_NAME : `${title} | ${SITE_NAME}`}</title>
      <meta name="description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={title || SITE_NAME} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      {image && (
        <>
          <meta property="og:image" content={image} />
          <meta name="twitter:card" content="summary_large_image" />
        </>
      )}
      <link rel="canonical" href={url} />
    </>
  )
}

import { raw } from 'hono/html'
import { Suspense } from 'hono/jsx/streaming'
import { type CardLink, linkCardHtml, type SiteMetadata } from '../lib/linkCard'
import { fetchSiteMetadata } from '../services/siteMetadata'

// For pages that cannot be read, so that the card does not look unfinished
const getFallback = ({ label }: CardLink): SiteMetadata => ({
  title: label.replace(/[/?#].*$/, ''),
  description: undefined,
  image: undefined,
})

const LoadedCard = async ({ link }: { link: CardLink }) => {
  const metadata = await fetchSiteMetadata(link.url)
  return <>{raw(linkCardHtml(link, metadata ?? getFallback(link)))}</>
}

/** Shows `skeleton` until the linked page's metadata has been streamed in */
export const LinkCard = ({
  link,
  skeleton,
}: {
  link: CardLink
  skeleton: string
}) => (
  <Suspense fallback={raw(skeleton)}>
    <LoadedCard link={link} />
  </Suspense>
)

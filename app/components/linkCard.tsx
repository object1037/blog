import { raw } from 'hono/html'
import { Suspense } from 'hono/jsx/streaming'
import { type CardLink, linkCardHtml } from '../lib/linkCard'
import { fetchSiteMetadata } from '../services/siteMetadata'

const LoadedCard = async ({ link }: { link: CardLink }) => (
  <>{raw(linkCardHtml(link, await fetchSiteMetadata(link.url)))}</>
)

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

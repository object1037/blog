/** The URL without its query, which may only be there to track visitors */
export const getPageUrl = (requestUrl: string): string => {
  const { origin, pathname } = new URL(requestUrl)
  return `${origin}${pathname}`
}

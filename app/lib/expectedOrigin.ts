// Each Worker Preview has its own subdomain under the RP ID, so the origin has
// to come from the request instead of the RP ID alone.
export const getExpectedOrigin = (requestUrl: string, rpID: string): string => {
  const { hostname, origin, protocol } = new URL(requestUrl)
  const isSecure = protocol === 'https:' || hostname === 'localhost'
  const isUnderRpID = hostname === rpID || hostname.endsWith(`.${rpID}`)

  return isSecure && isUnderRpID ? origin : `https://${rpID}`
}

class SessionExpiredError extends Error {
  override message = 'Session expired. Log in from another tab and try again'
}

/** Throws unless the request was carried out */
export const send = async (
  url: string,
  init: RequestInit,
): Promise<Response> => {
  const res = await fetch(url, init)
  // requireAuth redirects to the login page, which is not an error by itself
  if (res.redirected) throw new SessionExpiredError()
  if (!res.ok) {
    throw new Error(`${init.method} ${url} failed with ${res.status}`)
  }
  return res
}

/** Tells the author what failed, and what to do about it if that is known */
export const alertFailure = (message: string, error: unknown) => {
  console.error(error)
  alert(
    error instanceof SessionExpiredError
      ? `${message}. ${error.message}`
      : message,
  )
}

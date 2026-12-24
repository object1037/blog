export const PURGE_FAILED = 'X-Purge-Failed'

/** Tells the author when a change is saved but visitors may not see it yet */
export const warnIfNotPurged = (res: Response) => {
  if (res.headers.has(PURGE_FAILED)) {
    alert(
      'The change was made, but the cache could not be cleared. Visitors may see the old version for up to a day.',
    )
  }
}

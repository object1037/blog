let release: (() => void) | undefined

// Let the browser confirm before going back, reloading or closing the tab
export const guardLeave = (hasChanges: () => boolean) => {
  const confirmLeave = (e: BeforeUnloadEvent) => {
    if (hasChanges()) e.preventDefault()
  }
  window.addEventListener('beforeunload', confirmLeave)
  release = () => window.removeEventListener('beforeunload', confirmLeave)
  return release
}

export const releaseLeaveGuard = () => release?.()

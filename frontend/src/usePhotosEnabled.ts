import { useEffect, useState } from 'react'
import { photosApi } from './api/photos'

export function usePhotosEnabled(needed: boolean) {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    if (!needed) return
    let cancelled = false
    photosApi
      .status()
      .then((status) => status.enabled)
      // Offer the actions if the check itself fails; they report their own errors.
      .catch(() => true)
      .then((next) => {
        if (!cancelled) setEnabled(next)
      })
    return () => {
      cancelled = true
    }
  }, [needed])
  return enabled
}

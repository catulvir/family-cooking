import { useEffect, useRef, useState } from 'react'
import { photosApi, PhotoApiError, type PhotoAttempt, type PhotoSummary } from './api/photos'
import { preparePhoto } from './photoFiles'
import { messageFrom } from './errors'

type Photo = PhotoSummary | null
export interface PhotoChange {
  file?: File
  busy?: 'upload' | 'remove'
  error?: string
  notice?: string
  uploadAttempt?: PhotoAttempt
  removeAttempt?: PhotoAttempt
}
interface PhotoParent {
  id: string
  photo?: Photo
}

/**
 * Photo selections, running requests, and results for the parents of one view. It lives above
 * the detail screen so that navigation keeps a pending selection. `basePath` is the API collection.
 */
export function usePhotoChanges(basePath: string, needed: boolean) {
  const [changes, setChanges] = useState<Record<string, PhotoChange>>({})
  // Newer than the photo in any parent loaded or saved earlier, which may arrive late.
  const [latest, setLatest] = useState<Record<string, Photo>>({})
  const [enabled, setEnabled] = useState(false)
  const running = useRef(new Set<string>())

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

  const parentPath = (id: string) => `${basePath}/${id}`
  const patch = (id: string, next: PhotoChange) =>
    setChanges((current) => ({ ...current, [id]: { ...current[id], ...next } }))
  const replace = (id: string, next: PhotoChange) =>
    setChanges((current) => ({ ...current, [id]: next }))
  const setPhoto = (id: string, photo: Photo) =>
    setLatest((current) => ({ ...current, [id]: photo }))
  const photoOf = (parent: PhotoParent): Photo =>
    parent.id in latest ? latest[parent.id] : (parent.photo ?? null)

  const refresh = async (id: string) => {
    try {
      const photo = await photosApi.current(parentPath(id))
      setPhoto(id, photo)
      return photo
    } catch {
      // Keep showing what is already known.
      return undefined
    }
  }

  const run = async (parent: PhotoParent, kind: 'upload' | 'remove') => {
    const { id } = parent
    const change = changes[id]
    const file = change?.file
    if (running.current.has(id) || (kind === 'upload' && !file)) return
    running.current.add(id)
    const attemptKey = `${kind}Attempt` as const
    const attempt = change?.[attemptKey] ?? {
      operationId: crypto.randomUUID(),
      expectedPhotoId: photoOf(parent)?.id ?? null,
    }
    patch(id, { [attemptKey]: attempt, busy: kind, error: undefined, notice: undefined })
    try {
      if (kind === 'upload') {
        setPhoto(id, await photosApi.upload(parentPath(id), file!, attempt))
        replace(id, { notice: 'Photo saved.' })
      } else {
        setPhoto(id, await photosApi.remove(parentPath(id), attempt))
        patch(id, { busy: undefined, removeAttempt: undefined, notice: 'Photo removed.' })
      }
    } catch (reason) {
      const settled = reason instanceof PhotoApiError && reason.settled
      let error = messageFrom(reason)
      if (!settled) await refresh(id)
      else if (reason.status === 409) {
        const photo = await refresh(id)
        error =
          photo !== undefined && (photo?.id ?? null) !== attempt.expectedPhotoId
            ? 'Someone changed this photo. Check the current one, then try again.'
            : 'This change did not finish. Please try again.'
      }
      patch(id, { busy: undefined, error, [attemptKey]: settled ? undefined : attempt })
    } finally {
      running.current.delete(id)
    }
  }

  return {
    enabled,
    photoOf,
    refresh,
    changeOf: (id: string): PhotoChange => changes[id] ?? {},
    select: (id: string, file: File) => {
      if (running.current.has(id)) return
      try {
        replace(id, { file: preparePhoto(file) })
      } catch (reason) {
        patch(id, { error: messageFrom(reason), notice: undefined })
      }
    },
    cancel: (id: string) => {
      if (!running.current.has(id)) replace(id, {})
    },
    upload: (parent: PhotoParent) => run(parent, 'upload'),
    remove: (parent: PhotoParent) => run(parent, 'remove'),
  }
}

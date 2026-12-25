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
export interface PhotoParent {
  id: string
  name: string
  photo?: Photo
}

/**
 * Photo selections, running requests, and results for the parents of one view. It lives above
 * the detail screen so that navigation keeps a pending selection. `photoPath` gives the API path of a parent's photo.
 */
export function usePhotoChanges(photoPath: (parentId: string) => string, needed: boolean) {
  const [changes, setChanges] = useState<Record<string, PhotoChange>>({})
  // Results that parents loaded earlier do not know about yet. Photo IDs are never reused, so a
  // parent holding an ID that is neither the latest nor a superseded one was loaded afterwards.
  const [latest, setLatest] = useState<Record<string, { photo: Photo; superseded: string[] }>>({})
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

  const patch = (id: string, next: PhotoChange) =>
    setChanges((current) => ({ ...current, [id]: { ...current[id], ...next } }))
  const replace = (id: string, next: PhotoChange) =>
    setChanges((current) => ({ ...current, [id]: next }))
  const setPhoto = (id: string, photo: Photo, replaced: string | null) =>
    setLatest((current) => {
      const previous = current[id]
      const superseded = [...(previous?.superseded ?? []), previous?.photo?.id, replaced].filter(
        (old): old is string => !!old && old !== photo?.id,
      )
      return { ...current, [id]: { photo, superseded: [...new Set(superseded)] } }
    })
  const photoOf = (parent: PhotoParent): Photo => {
    const own = parent.photo ?? null
    const known = latest[parent.id]
    return !known || (own && !known.superseded.includes(own.id)) ? own : known.photo
  }

  const refresh = async (id: string, shown: string | null) => {
    try {
      const photo = await photosApi.current(photoPath(id))
      setPhoto(id, photo, shown)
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
        setPhoto(id, await photosApi.upload(photoPath(id), file!, attempt), attempt.expectedPhotoId)
        replace(id, { notice: 'Photo saved.' })
      } else {
        setPhoto(id, await photosApi.remove(photoPath(id), attempt), attempt.expectedPhotoId)
        patch(id, { busy: undefined, removeAttempt: undefined, notice: 'Photo removed.' })
      }
    } catch (reason) {
      const settled = reason instanceof PhotoApiError && reason.settled
      let error = messageFrom(reason)
      if (!settled) await refresh(id, attempt.expectedPhotoId)
      else if (reason.status === 409) {
        const photo = await refresh(id, attempt.expectedPhotoId)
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

export const dishPhotoPath = (id: string) => `/api/v1/dishes/${id}/photo`
export const recipePhotoPath = (id: string) => `/api/v1/recipes/${id}/photo`
export const avatarPath = () => '/api/v1/profile/avatar'

export type PhotoChanges = ReturnType<typeof usePhotoChanges>

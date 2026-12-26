import { useState } from 'react'
import { photosApi, type PhotoSummary } from './api/photos'

type Photo = PhotoSummary | null
export interface PhotoParent {
  id: string
  name: string
  photo?: Photo
}

export function useLatestPhotos(photoPath: (parentId: string) => string) {
  // Results that parents loaded earlier do not know about yet. Photo IDs are never reused, so a
  // parent holding an ID that is neither the latest nor a superseded one was loaded afterwards.
  const [latest, setLatest] = useState<Record<string, { photo: Photo; superseded: string[] }>>({})

  const photoOf = (parent: PhotoParent): Photo => {
    const own = parent.photo ?? null
    const known = latest[parent.id]
    return !known || (own && !known.superseded.includes(own.id)) ? own : known.photo
  }
  const record = (parentId: string, photo: Photo, replacedId: string | null) =>
    setLatest((current) => {
      const previous = current[parentId]
      const superseded = [...(previous?.superseded ?? []), previous?.photo?.id, replacedId].filter(
        (old): old is string => !!old && old !== photo?.id,
      )
      return { ...current, [parentId]: { photo, superseded: [...new Set(superseded)] } }
    })
  /** Undefined when the current photo could not be looked up. */
  const refresh = async (parentId: string, shownId: string | null) => {
    try {
      const photo = await photosApi.current(photoPath(parentId))
      record(parentId, photo, shownId)
      return photo
    } catch {
      return undefined
    }
  }
  return { photoOf, record, refresh }
}

import { useRef, useState } from 'react'
import { photosApi, PhotoApiError, type PhotoAttempt } from './api/photos'
import { preparePhoto } from './photoFiles'
import { messageFrom } from './errors'
import { useLatestPhotos, type PhotoParent } from './useLatestPhotos'
import { usePhotosEnabled } from './usePhotosEnabled'

type ChangeKind = 'upload' | 'remove'
interface PhotoChange {
  file?: File
  busy?: ChangeKind | 'prepare'
  error?: string
  notice?: string
  uploadAttempt?: PhotoAttempt
  removeAttempt?: PhotoAttempt
}

const removed: PhotoChange = { notice: 'Photo removed.' }
const changedElsewhere = 'Someone changed this photo. Check the current one, then try again.'

/** Use it above the detail screen, so that navigation keeps a pending selection. */
export function usePhotoChanges(photoPath: (parentId: string) => string, needed: boolean) {
  const enabled = usePhotosEnabled(needed)
  const { photoOf, record, refresh } = useLatestPhotos(photoPath)
  const [changes, setChanges] = useState<Record<string, PhotoChange>>({})
  const running = useRef(new Set<string>())

  const patch = (id: string, next: PhotoChange) =>
    setChanges((current) => ({ ...current, [id]: { ...current[id], ...next } }))
  const replace = (id: string, next: PhotoChange) =>
    setChanges((current) => ({ ...current, [id]: next }))

  const failedChange = async (
    id: string,
    kind: ChangeKind,
    attempt: PhotoAttempt,
    reason: unknown,
  ): Promise<PhotoChange> => {
    const error = messageFrom(reason)
    const settled = reason instanceof PhotoApiError && reason.settled
    if (settled && reason.status !== 409) return { error }

    const current = await refresh(id, attempt.expectedPhotoId)
    const changed = current !== undefined && (current?.id ?? null) !== attempt.expectedPhotoId
    if (settled)
      return { error: changed ? changedElsewhere : 'This change did not finish. Please try again.' }
    // Repeating a removal that already took effect would not touch the photo shown now.
    if (kind === 'remove' && changed) return current ? { error: changedElsewhere } : removed
    return { error, [`${kind}Attempt`]: attempt }
  }

  const run = async (parent: PhotoParent, kind: ChangeKind) => {
    const { id } = parent
    const change = changes[id]
    const file = change?.file
    if (running.current.has(id) || (kind === 'upload' && !file)) return
    running.current.add(id)
    const previousAttempt = change?.[`${kind}Attempt`]
    const attempt = previousAttempt ?? {
      operationId: crypto.randomUUID(),
      expectedPhotoId: photoOf(parent)?.id ?? null,
    }
    replace(id, { file, busy: kind })
    try {
      const photo =
        kind === 'upload'
          ? await photosApi.upload(photoPath(id), file!, attempt)
          : await photosApi.remove(photoPath(id), attempt)
      // A repeated operation returns its original result, which may be out of date by now.
      const current = previousAttempt && (await refresh(id, attempt.expectedPhotoId))
      if (current === undefined) record(id, photo, attempt.expectedPhotoId)
      replace(id, kind === 'upload' ? { notice: 'Photo saved.' } : removed)
    } catch (reason) {
      replace(id, { file, ...(await failedChange(id, kind, attempt, reason)) })
    } finally {
      running.current.delete(id)
    }
  }

  return {
    enabled,
    photoOf,
    refresh,
    changeOf: (id: string): PhotoChange => changes[id] ?? {},
    select: async (id: string, file: File) => {
      if (running.current.has(id)) return
      running.current.add(id)
      patch(id, { busy: 'prepare', error: undefined, notice: 'Preparing photo…' })
      try {
        replace(id, { file: await preparePhoto(file) })
      } catch (reason) {
        patch(id, { busy: undefined, error: messageFrom(reason), notice: undefined })
      } finally {
        running.current.delete(id)
      }
    },
    cancel: (id: string) => {
      if (!running.current.has(id)) replace(id, {})
    },
    upload: (parent: PhotoParent) => run(parent, 'upload'),
    remove: (parent: PhotoParent) => run(parent, 'remove'),
  }
}

export type PhotoChanges = ReturnType<typeof usePhotoChanges>

export interface PhotoSummary {
  id: string
  width: number
  height: number
  thumbnailWidth: number
  thumbnailHeight: number
}
export type PhotoVariant = 'thumbnail' | 'detail'

/** Repeat an attempt unchanged when its outcome is unknown; the server replays the result. */
export interface PhotoAttempt {
  operationId: string
  expectedPhotoId: string | null
}

export class PhotoApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /** The application itself answered, so the operation is known to have ended. */
    readonly settled = false,
  ) {
    super(message)
  }
}

const apiOrigin = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? ''

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`${apiOrigin}${path}`, { credentials: 'include', ...init })
  } catch (reason) {
    if (init.signal?.aborted) throw reason
    throw new PhotoApiError('Could not reach the server. Please try again.')
  }
  if (response.ok) return response
  let body: { code?: string; message?: string } = {}
  try {
    body = (await response.json()) as typeof body
  } catch {
    // Intermediaries may return a non-JSON failure.
  }
  const message =
    response.status === 401
      ? 'Your session has expired. Please sign in again.'
      : response.status === 403
        ? 'You do not have access to that action.'
        : (body.message ?? 'Something went wrong with this photo. Please try again.')
  throw new PhotoApiError(message, response.status, !!body.code)
}

async function csrfToken() {
  const { token } = (await (await request('/api/v1/auth/csrf')).json()) as { token: string }
  return token
}

async function photoFrom(response: Response) {
  return ((await response.json()) as { photo: PhotoSummary | null }).photo
}

export const dishPhotoPath = (id: string) => `/api/v1/dishes/${id}/photo`
export const recipePhotoPath = (id: string) => `/api/v1/recipes/${id}/photo`
export const avatarPath = () => '/api/v1/profile/avatar'

export const photosApi = {
  status: async () =>
    (await (await request('/api/v1/photos/status')).json()) as { enabled: boolean; ready: boolean },
  current: async (photoPath: string) => photoFrom(await request(photoPath)),
  upload: async (photoPath: string, file: File, attempt: PhotoAttempt) => {
    const body = new FormData()
    body.append('request', new Blob([JSON.stringify(attempt)], { type: 'application/json' }))
    body.append('file', file)
    // No Content-Type: the browser adds the multipart boundary.
    const headers = { 'X-CSRF-TOKEN': await csrfToken() }
    return photoFrom(await request(photoPath, { method: 'PUT', headers, body }))
  },
  remove: async (photoPath: string, attempt: PhotoAttempt) => {
    const headers = { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': await csrfToken() }
    const body = JSON.stringify(attempt)
    return photoFrom(await request(photoPath, { method: 'DELETE', headers, body }))
  },
  image: async (id: string, variant: PhotoVariant, signal: AbortSignal) =>
    (await request(`/api/v1/photos/${id}/${variant}`, { signal })).blob(),
}

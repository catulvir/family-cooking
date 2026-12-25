import { photosApi, PhotoApiError, type PhotoVariant } from './api/photos'

// The server handles few Storage requests at a time and answers 503 beyond that.
const maxConcurrent = 3
const retryDelays = [1000, 3000]
const waiting: (() => void)[] = []
let running = 0

/** Fetches private image bytes, bounding concurrency and retrying a busy server. */
export async function loadPhoto(id: string, variant: PhotoVariant, signal: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    await acquire(signal)
    try {
      return await photosApi.image(id, variant, signal)
    } catch (reason) {
      const busy = reason instanceof PhotoApiError && reason.status === 503
      if (!busy || attempt >= retryDelays.length) throw reason
    } finally {
      release()
    }
    await delay(retryDelays[attempt], signal)
  }
}

async function acquire(signal: AbortSignal) {
  signal.throwIfAborted()
  if (running < maxConcurrent) {
    running++
    return
  }
  await new Promise<void>((resolve, reject) => {
    const start = () => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }
    const cancel = () => {
      waiting.splice(waiting.indexOf(start), 1)
      reject(signal.reason)
    }
    waiting.push(start)
    signal.addEventListener('abort', cancel, { once: true })
  })
}

function release() {
  const next = waiting.shift()
  if (next) next()
  else running--
}

function delay(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, milliseconds)
    signal.addEventListener('abort', cancel, { once: true })
  })
}

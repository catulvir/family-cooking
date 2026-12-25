import { useEffect, useRef, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { PhotoApiError, type PhotoSummary, type PhotoVariant } from './api/photos'
import { loadPhoto } from './photoLoader'

interface PhotoImageProps {
  photo: PhotoSummary
  variant: PhotoVariant
  alt: string
  onMissing?: () => void
  /** Shown instead of a thumbnail while it loads or when it cannot be loaded. */
  fallback?: React.ReactNode
}

/** A private photo, fetched with the session. Give it a `key` of the photo ID. */
export default function PhotoImage(props: PhotoImageProps) {
  const [attempt, setAttempt] = useState(0)
  return (
    <LoadedPhoto key={attempt} {...props} onRetry={() => setAttempt((current) => current + 1)} />
  )
}

function LoadedPhoto({
  photo,
  variant,
  alt,
  onMissing,
  fallback,
  onRetry,
}: PhotoImageProps & { onRetry: () => void }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  const frame = useRef<HTMLSpanElement>(null)
  const missing = useRef(onMissing)
  useEffect(() => {
    missing.current = onMissing
  }, [onMissing])

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl = ''
    const load = async () => {
      try {
        const blob = await loadPhoto(photo.id, variant, controller.signal)
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      } catch (reason) {
        if (controller.signal.aborted) return
        setFailed(true)
        // Replaced or removed elsewhere: let the owner look up the current photo.
        if (reason instanceof PhotoApiError && reason.status === 404) missing.current?.()
      }
    }
    let observer: IntersectionObserver | undefined
    if (variant === 'thumbnail' && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return
          observer?.disconnect()
          void load()
        },
        { rootMargin: '200px' },
      )
      observer.observe(frame.current!)
    } else void load()
    return () => {
      observer?.disconnect()
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [photo.id, variant])

  const [width, height] =
    variant === 'detail'
      ? [photo.width, photo.height]
      : [photo.thumbnailWidth, photo.thumbnailHeight]
  return (
    <span
      ref={frame}
      className={`photo-frame ${variant}`}
      style={
        variant === 'detail'
          ? {
              aspectRatio: `${width} / ${height}`,
              // Narrow a tall photo so that all of it fits on the screen.
              width: `min(${width}px, ${(75 * width) / height}vh)`,
            }
          : undefined
      }
    >
      {url && !failed ? (
        <img src={url} alt={alt} width={width} height={height} onError={() => setFailed(true)} />
      ) : failed && variant === 'detail' ? (
        <span className="photo-failed">
          <span>This photo could not be loaded.</span>
          <button type="button" className="secondary" onClick={onRetry}>
            Try loading again
          </button>
        </span>
      ) : (
        (fallback ?? (failed && <ImageOff aria-hidden="true" />))
      )}
    </span>
  )
}

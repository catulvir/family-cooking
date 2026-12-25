import { UserRound } from 'lucide-react'
import type { PhotoSummary } from './api/photos'
import PhotoImage from './PhotoImage'

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const used = words.length > 1 ? [words[0], words.at(-1)!] : words
  // Spread by code point, so that letters outside the basic plane stay whole.
  return used.map((word) => [...word][0].toLocaleUpperCase()).join('')
}

/** Decorative: always place it beside the name or label it illustrates. */
export default function Avatar({
  name,
  photo,
  onMissing,
}: {
  name?: string | null
  photo?: PhotoSummary | null
  onMissing?: () => void
}) {
  const fallback = initials(name ?? '') || <UserRound />
  return (
    <span className="avatar" aria-hidden="true">
      {photo ? (
        <PhotoImage
          key={photo.id}
          photo={photo}
          variant="thumbnail"
          alt=""
          fallback={fallback}
          onMissing={onMissing}
        />
      ) : (
        fallback
      )}
    </span>
  )
}

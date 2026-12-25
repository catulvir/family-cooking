import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2, Upload, UtensilsCrossed } from 'lucide-react'
import type { PhotoSummary } from './api/photos'
import { photoAccept, photoLimits } from './photoFiles'
import type { PhotoChange } from './usePhotoChanges'
import PhotoImage from './PhotoImage'

export function MealThumbnail({
  photo,
  onMissing,
}: {
  photo: PhotoSummary | null
  onMissing: () => void
}) {
  // Decorative: the meal name is right beside it.
  return photo ? (
    <PhotoImage key={photo.id} photo={photo} variant="thumbnail" alt="" onMissing={onMissing} />
  ) : (
    <span className="photo-frame thumbnail" aria-hidden="true">
      <UtensilsCrossed />
    </span>
  )
}

export default function MealPhoto({
  mealName,
  photo,
  change,
  editable,
  active,
  onMissing,
  onSelect,
  onCancel,
  onUpload,
  onRemove,
}: {
  mealName: string
  photo: PhotoSummary | null
  change: PhotoChange
  editable: boolean
  active: boolean
  onMissing: () => void
  onSelect: (file: File) => void
  onCancel: () => void
  onUpload: () => void
  onRemove: () => Promise<void>
}) {
  const { file, busy, error, notice } = change
  const [confirming, setConfirming] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const removeButton = useRef<HTMLButtonElement>(null)
  const keepButton = useRef<HTMLButtonElement>(null)
  const stage = confirming ? 'confirm' : file ? 'selected' : 'idle'
  const previousStage = useRef(stage)
  useEffect(() => {
    const previous = previousStage.current
    previousStage.current = stage
    if (!active || previous === stage) return
    if (stage === 'confirm') keepButton.current?.focus()
    // The control that was just used is gone; continue from the nearest one.
    else if (
      stage === 'idle' &&
      (!document.activeElement || document.activeElement === document.body)
    )
      (previous === 'confirm' && removeButton.current
        ? removeButton
        : chooseButton
      ).current?.focus()
  }, [active, stage])
  const keepOnEscape = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape' && !busy) setConfirming(false)
  }
  const choose = () => input.current?.click()

  return (
    <section className="meal-photo" aria-label="Meal photo">
      {photo ? (
        <PhotoImage
          key={photo.id}
          photo={photo}
          variant="detail"
          alt={`Photo of ${mealName}`}
          onMissing={onMissing}
        />
      ) : (
        <p className="photo-empty">
          <UtensilsCrossed aria-hidden="true" /> No photo yet.
        </p>
      )}
      {editable && (
        <>
          <input
            ref={input}
            type="file"
            hidden
            aria-label="Choose a meal photo"
            accept={photoAccept}
            onChange={(event) => {
              const selected = event.target.files?.[0]
              if (selected) onSelect(selected)
              // Allow choosing the same file again after cancelling.
              event.target.value = ''
            }}
          />
          {file && <SelectedPhoto key={`${file.name}-${file.lastModified}`} file={file} />}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <output>{notice}</output>
          {stage === 'confirm' ? (
            <section aria-label="Confirm photo removal">
              <p>Remove this photo from the meal? This cannot be undone.</p>
              <div className="form-actions">
                <button
                  ref={keepButton}
                  type="button"
                  disabled={!!busy}
                  onClick={() => setConfirming(false)}
                  onKeyDown={keepOnEscape}
                >
                  Keep photo
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={!!busy}
                  onClick={() => {
                    void onRemove().then(() => setConfirming(false))
                  }}
                  onKeyDown={keepOnEscape}
                >
                  {busy === 'remove' ? 'Removing…' : 'Yes, remove photo'}
                </button>
              </div>
            </section>
          ) : (
            <>
              <div className="form-actions">
                {file ? (
                  <>
                    <button type="button" disabled={!!busy} onClick={onUpload}>
                      <Upload aria-hidden="true" />
                      {busy === 'upload' ? 'Uploading…' : 'Upload photo'}
                    </button>
                    <button type="button" className="secondary" disabled={!!busy} onClick={choose}>
                      Choose another
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={!!busy}
                      onClick={onCancel}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      ref={chooseButton}
                      type="button"
                      className="secondary"
                      disabled={!!busy}
                      onClick={choose}
                    >
                      <ImagePlus aria-hidden="true" /> {photo ? 'Replace photo' : 'Add photo'}
                    </button>
                    {photo && (
                      <button
                        ref={removeButton}
                        type="button"
                        className="secondary"
                        disabled={!!busy}
                        onClick={() => setConfirming(true)}
                      >
                        <Trash2 aria-hidden="true" />
                        {busy === 'remove' ? 'Removing…' : 'Remove photo'}
                      </button>
                    )}
                  </>
                )}
              </div>
              <p className="access-note">{photoLimits}</p>
            </>
          )}
        </>
      )}
    </section>
  )
}

/** Local only: nothing is sent until the member chooses Upload. */
function SelectedPhoto({ file }: { file: File }) {
  const [unsupported, setUnsupported] = useState(false)
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file)
    if (image.current) image.current.src = objectUrl
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])
  return (
    <figure className="photo-preview">
      {!unsupported && (
        <img ref={image} alt="Preview of your selection" onError={() => setUnsupported(true)} />
      )}
      <figcaption>
        {unsupported
          ? `${file.name}: this browser cannot preview this file, but you can still upload it.`
          : `${file.name}: not uploaded yet.`}
      </figcaption>
    </figure>
  )
}

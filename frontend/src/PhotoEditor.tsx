import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2, Upload, UtensilsCrossed } from 'lucide-react'
import { photoAccept, photoLimits } from './photoFiles'
import type { PhotoChanges, PhotoParent } from './usePhotoChanges'
import PhotoImage from './PhotoImage'
import Avatar from './Avatar'

const wording = {
  meal: { label: 'Meal photo', place: 'the meal' },
  recipe: { label: 'Recipe photo', place: 'the recipe' },
  profile: { label: 'Profile photo', place: 'your profile' },
}

interface PhotoEditorProps {
  photos: PhotoChanges
  parent: PhotoParent
}

export function PhotoThumbnail({ photos, parent }: PhotoEditorProps) {
  const photo = photos.photoOf(parent)
  // Decorative: the name is right beside it.
  return photo ? (
    <PhotoImage
      key={photo.id}
      photo={photo}
      variant="thumbnail"
      alt=""
      onMissing={() => void photos.refresh(parent.id, photo.id)}
    />
  ) : (
    <span className="photo-frame thumbnail" aria-hidden="true">
      <UtensilsCrossed />
    </span>
  )
}

/** The photo of a saved meal, recipe, or profile, with its own actions. Give it a `key` of the parent ID. */
export default function PhotoEditor({
  photos,
  parent,
  noun,
  editable = false,
  active = true,
}: PhotoEditorProps & {
  noun: keyof typeof wording
  editable?: boolean
  active?: boolean
}) {
  const photo = photos.photoOf(parent)
  const { file, busy, error, notice } = photos.changeOf(parent.id)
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
    <section className={`photo-editor ${noun}`} aria-label={wording[noun].label}>
      {photo ? (
        <PhotoImage
          key={photo.id}
          photo={photo}
          variant="detail"
          alt={noun === 'profile' ? 'Your profile photo' : `Photo of ${parent.name}`}
          onMissing={() => void photos.refresh(parent.id, photo.id)}
        />
      ) : noun === 'profile' ? (
        <Avatar name={parent.name} />
      ) : (
        <p className="photo-empty">
          <UtensilsCrossed aria-hidden="true" /> No photo yet.
        </p>
      )}
      {editable && photos.enabled && (
        <>
          <input
            ref={input}
            type="file"
            hidden
            aria-label={`Choose a ${noun} photo`}
            accept={photoAccept}
            onChange={(event) => {
              const selected = event.target.files?.[0]
              if (selected) photos.select(parent.id, selected)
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
              <p>Remove this photo from {wording[noun].place}? This cannot be undone.</p>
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
                    void photos.remove(parent).then(() => setConfirming(false))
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
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => void photos.upload(parent)}
                    >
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
                      onClick={() => photos.cancel(parent.id)}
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

import { useEffect, useState } from 'react'
import ProfileForm from './ProfileForm'
import PhotoEditor from './PhotoEditor'
import type { PhotoChanges, PhotoParent } from './usePhotoChanges'
import { profileApi, type ProfileData } from './api/profile'
import { messageFrom } from './errors'

export default function Profile({
  active,
  photos,
  self,
  onChanged,
}: {
  active: boolean
  photos: PhotoChanges
  self: PhotoParent
  onChanged: (profile: ProfileData) => void
}) {
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!loading) return
    let cancelled = false
    profileApi
      .get()
      .then((value) => {
        if (!cancelled) {
          setProfile(value)
          onChanged(value)
        }
      })
      .catch((reason) => {
        if (!cancelled) setError(messageFrom(reason))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [loading, onChanged])
  return (
    <section className="journal" aria-labelledby="profile-title">
      <h2 id="profile-title">Profile</h2>
      {profile ? (
        <>
          {/* Outside the form: photo changes never touch the name draft. */}
          <PhotoEditor photos={photos} parent={self} noun="profile" editable active={active} />
          <ProfileForm initialProfile={profile} active={active} onChanged={onChanged} />
        </>
      ) : error ? (
        <>
          <p className="error" role="alert">
            {error}
          </p>
          <button
            className="secondary"
            onClick={() => {
              setError('')
              setLoading(true)
            }}
          >
            Retry profile
          </button>
        </>
      ) : (
        <output>Loading profile…</output>
      )}
    </section>
  )
}

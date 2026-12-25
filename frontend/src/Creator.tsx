import { useContext } from 'react'
import type { MemberSummary } from './api/auth'
import Avatar from './Avatar'
import { SelfContext } from './selfContext'

/** Who added a meal or recipe. Members without a display name stay generic; emails are private. */
export default function Creator({ member }: { member?: MemberSummary | null }) {
  const self = useContext(SelfContext)
  if (!member) return null
  const { displayName, avatar } = self?.id === member.id ? self : member
  return (
    <p className="creator">
      <Avatar name={displayName} photo={avatar} />
      Added by {displayName || 'Family member'}
    </p>
  )
}

import { createContext } from 'react'
import type { MemberSummary } from './api/auth'

/** The signed-in member as other views should show them, ahead of lists loaded before a profile edit. */
export const SelfContext = createContext<MemberSummary | null>(null)

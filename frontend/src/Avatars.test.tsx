import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import type { PhotoSummary } from './api/photos'
import type { Dish } from './api/dishes'
import type { Recipe } from './api/recipes'

const summary = (id: string): PhotoSummary => ({
  id,
  width: 256,
  height: 256,
  thumbnailWidth: 256,
  thumbnailHeight: 256,
})
interface Account {
  id: string
  email: string
  displayName: string | null
  avatar: PhotoSummary | null
  version: number
}
const anna: Account = {
  id: 'anna',
  email: 'anna@example.com',
  displayName: 'Anna Kalna',
  avatar: null,
  version: 0,
}
const boris: Account = { ...anna, id: 'boris', email: 'boris@example.com', displayName: null }

let account: Account
let creator: Account
let writes: { method: string; expectedPhotoId: string | null }[]
let nameWrites: Record<string, unknown>[]
let images: string[]
let uploadFailure: number | undefined
let pendingUpload: Promise<void> | undefined
let brokenImages: boolean
let blobUrls: Set<string>

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status })
const readText = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(reader.result as string))
    reader.readAsText(blob)
  })
const member = ({ id, displayName, avatar }: Account) => ({ id, displayName, avatar })
const user = () => ({
  ...member(account),
  email: account.email,
  role: 'MEMBER',
  status: 'ACTIVE',
  mustChangePassword: false,
})
const profile = () => ({
  email: account.email,
  displayName: account.displayName,
  avatar: account.avatar,
  version: account.version,
})
const meal = () =>
  ({
    id: 'lunch',
    name: 'Sunday lunch',
    preparedOn: '2026-11-15',
    location: null,
    notes: null,
    createdBy: creator.id,
    createdAt: '2026-11-15T10:00:00Z',
    updatedAt: '2026-11-15T10:00:00Z',
    canEdit: false,
    recipe: { id: 'soup', name: 'Family soup' },
    photo: null,
    creator: member(creator),
  }) satisfies Dish
const recipe = () =>
  ({
    id: 'soup',
    name: 'Family soup',
    servings: null,
    notes: null,
    ingredients: [{ name: 'Salt', quantity: null, unit: null }],
    instructions: [{ text: 'Cook.' }],
    createdBy: creator.id,
    createdAt: '2026-11-14T10:00:00Z',
    updatedAt: '2026-11-14T10:00:00Z',
    version: 0,
    canEdit: false,
    tags: [],
    photo: null,
    creator: member(creator),
  }) satisfies Recipe

async function changeAvatar(init: RequestInit) {
  const target = account
  const form = init.body instanceof FormData ? init.body : undefined
  const { expectedPhotoId } = JSON.parse(
    form ? await readText(form.get('request') as Blob) : (init.body as string),
  )
  writes.push({ method: init.method!, expectedPhotoId })
  await pendingUpload
  if (uploadFailure)
    return json({ code: 'PHOTO_UNAVAILABLE', message: 'Photos are unavailable.' }, uploadFailure)
  target.avatar = form ? summary(`avatar-${writes.length}`) : null
  return json({ photo: target.avatar })
}

beforeEach(() => {
  account = { ...anna }
  creator = account
  writes = []
  nameWrites = []
  images = []
  uploadFailure = undefined
  pendingUpload = undefined
  brokenImages = false
  blobUrls = new Set()
  let urls = 0
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = () => {
        const url = `blob:test-${++urls}`
        blobUrls.add(url)
        return url
      }
      static override revokeObjectURL = (url: string) => void blobUrls.delete(url)
    },
  )
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const path = new URL(url, 'http://localhost').pathname
      if (path === '/api/v1/auth/me' || path === '/api/v1/auth/login') return json(user())
      if (path === '/api/v1/auth/csrf') return json({ token: 'test-csrf' })
      if (path === '/api/v1/auth/logout') return new Response(null, { status: 204 })
      if (path === '/api/v1/photos/status') return json({ enabled: true, ready: true })
      if (path === '/api/v1/dishes') return json([meal()])
      if (path === '/api/v1/recipes/soup') return json(recipe())
      if (path === '/api/v1/profile/avatar')
        return init.method ? changeAvatar(init) : json({ photo: account.avatar })
      if (path === '/api/v1/profile') {
        if (init.method === 'PUT') {
          const input = JSON.parse(init.body as string)
          nameWrites.push(input)
          account.displayName = input.displayName
          account.version++
        }
        return json(profile())
      }
      if (path.startsWith('/api/v1/photos/')) {
        images.push(path)
        return brokenImages ? json({}, 500) : new Response('jpeg')
      }
      throw new Error(`Unexpected request: ${path}`)
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const openProfile = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Account' }))
  click('Profile')
  return screen.findByLabelText('Display name (optional)')
}
const choose = async () => {
  const input = await screen.findByLabelText('Choose a profile photo')
  const file = new File(['image'], 'me.jpg', { type: 'image/jpeg' })
  await act(async () => void fireEvent.change(input, { target: { files: [file] } }))
}
const accountButton = () => screen.getByRole('button', { name: 'Account' })

it('uploads and removes an avatar and refreshes the account button and own meals at once', async () => {
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Sunday lunch' }))
  const label = screen.getByText(/Added by/)
  expect(label).toHaveTextContent('Added by Anna Kalna')
  expect(label.querySelector('.avatar')).toHaveTextContent('AK')
  expect(accountButton()).toHaveTextContent('AK')

  await openProfile()
  await choose()
  expect(screen.getByAltText('Preview of your selection')).toBeInTheDocument()
  expect(writes).toEqual([])
  click('Upload photo')
  expect(await screen.findByText('Photo saved.')).toBeInTheDocument()
  await waitFor(() => expect(accountButton().querySelector('img')).toBeInTheDocument())
  expect(accountButton()).toHaveAccessibleName('Account')
  click('Journal')
  await waitFor(() => expect(screen.getByText(/Added by/).querySelector('img')).toBeInTheDocument())

  await openProfile()
  click('Remove photo')
  expect(screen.getByText(/Remove this photo from your profile\?/)).toBeInTheDocument()
  click('Yes, remove photo')
  expect(await screen.findByText('Photo removed.')).toBeInTheDocument()
  expect(accountButton()).toHaveTextContent('AK')
  expect(writes).toEqual([
    { method: 'PUT', expectedPhotoId: null },
    { method: 'DELETE', expectedPhotoId: 'avatar-1' },
  ])
})

it('keeps the avatar and name draft after a failed upload and saves them separately', async () => {
  account.avatar = summary('avatar-old')
  render(<App />)
  const field = await openProfile()
  fireEvent.change(field, { target: { value: 'Anna Liepa' } })
  await choose()
  uploadFailure = 503
  click('Upload photo')
  expect(await screen.findByRole('alert')).toHaveTextContent('Photos are unavailable.')
  expect(field).toHaveValue('Anna Liepa')
  expect(account.avatar.id).toBe('avatar-old')
  expect(accountButton().querySelector('img')).toBeInTheDocument()

  click('Save profile')
  expect(await screen.findByText('Signed in as Anna Liepa')).toBeInTheDocument()
  expect(nameWrites).toEqual([{ displayName: 'Anna Liepa', version: 0 }])
  expect(screen.getByText(/me\.jpg/)).toBeInTheDocument()
  click('Journal')
  fireEvent.click(await screen.findByRole('button', { name: 'Sunday lunch' }))
  expect(screen.getByText(/Added by/)).toHaveTextContent('Added by Anna Liepa')
  await openProfile()
  expect(screen.getByText(/me\.jpg/)).toBeInTheDocument()
})

it('labels other creators without exposing an email', async () => {
  creator = { ...boris, avatar: summary('avatar-boris') }
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Sunday lunch' }))
  expect(screen.getByText(/Added by/)).toHaveTextContent('Added by Family member')
  await waitFor(() => expect(images).toContain('/api/v1/photos/avatar-boris/thumbnail'))
  click('View recipe: Family soup')
  const region = await screen.findByRole('region', { name: 'Linked recipe' })
  expect(await within(region).findByText(/Added by/)).toHaveTextContent('Added by Family member')
  expect(document.body).not.toHaveTextContent('boris@example.com')
})

it('falls back to initials or a generic icon when there is no usable avatar', async () => {
  account.avatar = summary('avatar-broken')
  brokenImages = true
  render(<App />)
  await waitFor(() => expect(accountButton()).toHaveTextContent('AK'))
  await waitFor(() => expect(images).toHaveLength(1))
  const field = await openProfile()
  fireEvent.change(field, { target: { value: '' } })
  click('Save profile')
  expect(await screen.findByText('Signed in as anna@example.com')).toBeInTheDocument()
  expect(accountButton().textContent?.trim()).toBe('Account')
  expect(accountButton().querySelector('.avatar svg')).toBeInTheDocument()
})

it('clears selections on sign out and ignores a late upload in the next session', async () => {
  render(<App />)
  await openProfile()
  await choose()
  let finish!: () => void
  pendingUpload = new Promise((resolve) => (finish = resolve))
  click('Upload photo')
  await waitFor(() => expect(writes).toHaveLength(1))
  click('Account')
  click('Sign out')
  await screen.findByRole('button', { name: 'Sign in' })
  expect(blobUrls.size).toBe(0)

  account = { ...boris, displayName: 'Boris' }
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'boris@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password' } })
  click('Sign in')
  await screen.findByText('Signed in as Boris')
  await act(async () => finish())
  await openProfile()
  expect(accountButton()).toHaveTextContent('B')
  expect(accountButton().querySelector('img')).not.toBeInTheDocument()
  expect(screen.queryByText(/me\.jpg/)).not.toBeInTheDocument()
})

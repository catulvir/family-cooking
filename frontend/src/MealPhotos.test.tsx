import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Dish } from './api/dishes'
import type { PhotoSummary } from './api/photos'

const summary = (id: string): PhotoSummary => ({
  id,
  width: 1600,
  height: 900,
  thumbnailWidth: 320,
  thumbnailHeight: 180,
})
const soup: Dish = {
  id: 'soup',
  name: 'Pumpkin soup',
  preparedOn: '2026-10-23',
  location: null,
  notes: null,
  createdBy: 'member-1',
  createdAt: '2026-10-23T10:00:00Z',
  updatedAt: '2026-10-23T10:00:00Z',
  canEdit: true,
  recipe: null,
  photo: null,
}
const conflict = { code: 'PHOTO_CONFLICT', message: 'The photo changed.' }
const unavailable = { code: 'PHOTO_UNAVAILABLE', message: 'Photos are temporarily unavailable.' }

interface Mutation {
  method: string
  dish: string
  operationId: string
  expectedPhotoId: string | null
  file?: File
  init: RequestInit
}
type Failure = 'network' | { status: number; body: unknown }

let records: Dish[]
let mutations: Mutation[]
let requests: string[]
let photosEnabled: boolean
let failMutation: Failure | undefined
let beforeMutation: (() => Promise<void> | void) | undefined
let replays: Map<string, PhotoSummary | null>
let currentPhotoFails: boolean
let imageFailures: number[]
let blobUrls: Set<string>

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status })
const readText = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(reader.result as string))
    reader.readAsText(blob)
  })

async function mutate(dish: Dish, init: RequestInit) {
  const form = init.body instanceof FormData ? init.body : undefined
  const details = JSON.parse(
    form ? await readText(form.get('request') as Blob) : (init.body as string),
  )
  mutations.push({
    ...details,
    method: init.method!,
    dish: dish.id,
    file: form?.get('file') as File | undefined,
    init,
  })
  await beforeMutation?.()
  if (failMutation === 'network') throw new TypeError('Failed to fetch')
  if (failMutation) return json(failMutation.body, failMutation.status)
  if (replays.has(details.operationId)) return json({ photo: replays.get(details.operationId) })
  if (details.expectedPhotoId !== (dish.photo?.id ?? null)) return json(conflict, 409)
  dish.photo = form ? summary(`photo-${mutations.length}`) : null
  return json({ photo: dish.photo })
}

beforeEach(() => {
  records = [{ ...soup }]
  mutations = []
  requests = []
  photosEnabled = true
  failMutation = undefined
  beforeMutation = undefined
  replays = new Map()
  currentPhotoFails = false
  imageFailures = []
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
      requests.push(`${init.method ?? 'GET'} ${path}`)
      if (init.credentials !== 'include') throw new Error(`No session sent to ${path}`)
      if (path === '/api/v1/auth/me')
        return json({
          email: 'member@example.com',
          role: 'MEMBER',
          status: 'ACTIVE',
          mustChangePassword: false,
        })
      if (path === '/api/v1/auth/csrf') return json({ token: 'test-csrf' })
      if (path === '/api/v1/auth/logout') return new Response(null, { status: 204 })
      if (path === '/api/v1/photos/status') return json({ enabled: photosEnabled, ready: true })
      if (path === '/api/v1/dishes') return json(records)
      if (path.startsWith('/api/v1/photos/')) {
        const failure = imageFailures.shift()
        return failure ? json(unavailable, failure) : new Response('jpeg')
      }
      const [, id, photo] = /^\/api\/v1\/dishes\/([^/]+)(\/photo)?$/.exec(path) ?? []
      const dish = records.find((entry) => entry.id === id)
      if (dish && photo && init.method) return mutate(dish, init)
      if (dish && photo) {
        if (currentPhotoFails) throw new TypeError('Failed to fetch')
        return json({ photo: dish.photo })
      }
      if (dish && init.method === 'PUT') {
        Object.assign(dish, JSON.parse(init.body as string))
        return json(dish)
      }
      throw new Error(`Unexpected request: ${path}`)
    }),
  )
})
afterEach(() => {
  vi.restoreAllMocks()
  Reflect.deleteProperty(HTMLImageElement.prototype, 'decode')
  vi.unstubAllGlobals()
})

const openMeal = async (name = 'Pumpkin soup') =>
  fireEvent.click(await screen.findByRole('button', { name }))
const photoSection = () => screen.getByRole('region', { name: 'Meal photo' })
const choose = async (file = new File(['image'], 'dinner.jpg', { type: 'image/jpeg' })) => {
  const input = await screen.findByLabelText('Choose a meal photo')
  await act(async () => void fireEvent.change(input, { target: { files: [file] } }))
}
/** jsdom cannot decode or draw images, so this stands in for the browser's own support. */
function browserDecodes(width: number, height: number, decoded: Promise<void> = Promise.resolve()) {
  const drawn = { width: 0, height: 0 }
  const image = HTMLImageElement.prototype
  Object.defineProperty(image, 'decode', { configurable: true, value: () => decoded })
  vi.spyOn(image, 'naturalWidth', 'get').mockReturnValue(width)
  vi.spyOn(image, 'naturalHeight', 'get').mockReturnValue(height)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect: () => {},
    drawImage: (_: unknown, _x: number, _y: number, w: number, h: number) =>
      Object.assign(drawn, { width: w, height: h }),
  } as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) =>
    done(new Blob(['smaller'], { type })),
  )
  return drawn
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const imageRequests = () =>
  requests.filter((entry) => /photos\/.*\/(detail|thumbnail)$/.test(entry))

describe('meal photos', () => {
  it('shows journal thumbnails and the full photo to a member who cannot edit', async () => {
    records = [
      { ...soup, canEdit: false, photo: summary('photo-a') },
      { ...soup, id: 'plain', name: 'Plain rice', canEdit: false },
    ]
    const { container } = render(<App />)
    await screen.findByRole('button', { name: 'Pumpkin soup' })
    await waitFor(() => expect(container.querySelectorAll('.dish-list img')).toHaveLength(1))
    expect(imageRequests()).toEqual(['GET /api/v1/photos/photo-a/thumbnail'])

    await openMeal()
    expect(await screen.findByRole('img', { name: 'Photo of Pumpkin soup' })).toBeInTheDocument()
    expect(imageRequests()).toHaveLength(2)
    expect(blobUrls.size).toBe(1)
    expect(within(photoSection()).queryByRole('button')).not.toBeInTheDocument()

    click('Back to meals')
    await openMeal('Plain rice')
    expect(within(photoSection()).getByText('No photo yet.')).toBeInTheDocument()
    expect(blobUrls.size).toBe(0)
  })

  it('keeps a selection local until Upload and then shows the saved photo everywhere', async () => {
    const { container } = render(<App />)
    await openMeal()
    await choose()
    expect(screen.getByAltText('Preview of your selection')).toBeInTheDocument()
    expect(within(photoSection()).getByText(/dinner\.jpg/)).toBeInTheDocument()
    click('Cancel')
    expect(screen.queryByAltText('Preview of your selection')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add photo' })).toHaveFocus()
    expect(mutations).toEqual([])
    expect(blobUrls.size).toBe(0)

    await choose()
    click('Upload photo')
    expect(await screen.findByRole('img', { name: 'Photo of Pumpkin soup' })).toBeInTheDocument()
    expect(screen.getByText('Photo saved.')).toBeInTheDocument()
    expect(mutations).toHaveLength(1)
    expect(mutations[0]).toMatchObject({ method: 'PUT', dish: 'soup', expectedPhotoId: null })
    expect(mutations[0].file?.type).toBe('image/jpeg')
    // The browser must add the multipart boundary itself.
    expect(mutations[0].init.headers).toEqual({ 'X-CSRF-TOKEN': 'test-csrf' })

    click('Back to meals')
    await waitFor(() => expect(container.querySelectorAll('.dish-list img')).toHaveLength(1))
  })

  it('keeps the selection and existing photo after a rejected upload', async () => {
    records[0].photo = summary('photo-a')
    failMutation = { status: 503, body: unavailable }
    render(<App />)
    await openMeal()
    await choose()
    click('Upload photo')
    expect(await screen.findByRole('alert')).toHaveTextContent(unavailable.message)
    expect(screen.getByRole('img', { name: 'Photo of Pumpkin soup' })).toBeInTheDocument()
    expect(screen.getByAltText('Preview of your selection')).toBeInTheDocument()

    failMutation = undefined
    click('Upload photo')
    expect(await screen.findByText('Photo saved.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    // A rejected operation is finished, so its ID must not be reused.
    expect(mutations[1].operationId).not.toBe(mutations[0].operationId)
    expect(mutations[1].expectedPhotoId).toBe('photo-a')
  })

  it.each<[string, Failure]>([
    ['a lost response', 'network'],
    ['a gateway error', { status: 502, body: '<html>' }],
  ])('repeats the same operation after %s', async (_, failure) => {
    failMutation = failure
    render(<App />)
    await openMeal()
    await choose()
    click('Upload photo')
    await screen.findByRole('alert')
    failMutation = undefined
    click('Upload photo')
    expect(await screen.findByText('Photo saved.')).toBeInTheDocument()
    expect(mutations[1].operationId).toBe(mutations[0].operationId)
    expect(mutations[1].expectedPhotoId).toBe(mutations[0].expectedPhotoId)
  })

  it('never overwrites a newer photo and lets the member decide after a conflict', async () => {
    records[0].photo = summary('photo-a')
    render(<App />)
    await openMeal()
    await choose()
    records[0].photo = summary('photo-newer')
    click('Upload photo')
    expect(await screen.findByRole('alert')).toHaveTextContent('Someone changed this photo')
    expect(records[0].photo.id).toBe('photo-newer')
    await waitFor(() => expect(imageRequests().at(-1)).toContain('photo-newer/detail'))
    expect(screen.getByAltText('Preview of your selection')).toBeInTheDocument()

    click('Upload photo')
    expect(await screen.findByText('Photo saved.')).toBeInTheDocument()
    expect(mutations[1].expectedPhotoId).toBe('photo-newer')
  })

  it('removes a photo only after confirmation and protects a newer one', async () => {
    records[0].photo = summary('photo-a')
    render(<App />)
    await openMeal()
    fireEvent.click(await screen.findByRole('button', { name: 'Remove photo' }))
    const keep = screen.getByRole('button', { name: 'Keep photo' })
    expect(keep).toHaveFocus()
    fireEvent.keyDown(keep, { key: 'Escape' })
    expect(screen.getByRole('button', { name: 'Remove photo' })).toHaveFocus()
    expect(mutations).toEqual([])

    records[0].photo = summary('photo-newer')
    click('Remove photo')
    click('Yes, remove photo')
    expect(await screen.findByRole('alert')).toHaveTextContent('Someone changed this photo')
    expect(records[0].photo.id).toBe('photo-newer')

    click('Remove photo')
    click('Yes, remove photo')
    expect(await screen.findByText('Photo removed.')).toBeInTheDocument()
    expect(mutations.at(-1)).toMatchObject({ method: 'DELETE', expectedPhotoId: 'photo-newer' })
    expect(screen.getByText('No photo yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add photo' })).toHaveFocus()
  })

  describe('when the response to a removal is lost', () => {
    const removeWithLostResponse = async (photoAfterwards: PhotoSummary | null) => {
      records[0].photo = summary('photo-a')
      failMutation = 'network'
      beforeMutation = () => {
        records[0].photo = photoAfterwards
      }
      render(<App />)
      await openMeal()
      fireEvent.click(await screen.findByRole('button', { name: 'Remove photo' }))
      click('Yes, remove photo')
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Yes, remove photo' })).not.toBeInTheDocument(),
      )
      replays.set(mutations[0].operationId, null)
      failMutation = undefined
      beforeMutation = undefined
    }

    it('reports the removal once the photo is known to be gone', async () => {
      await removeWithLostResponse(null)
      expect(screen.getByText('Photo removed.')).toBeInTheDocument()
      expect(screen.getByText('No photo yet.')).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('treats removing a photo added since then as a new removal', async () => {
      await removeWithLostResponse(summary('photo-newer'))
      expect(screen.getByRole('alert')).toHaveTextContent('Someone changed this photo')
      expect(await screen.findByRole('img', { name: 'Photo of Pumpkin soup' })).toBeInTheDocument()

      click('Remove photo')
      click('Yes, remove photo')
      expect(await screen.findByText('Photo removed.')).toBeInTheDocument()
      expect(mutations[1].operationId).not.toBe(mutations[0].operationId)
      expect(mutations[1].expectedPhotoId).toBe('photo-newer')
      expect(records[0].photo).toBeNull()
    })

    it('shows a photo added since then after repeating the removal', async () => {
      currentPhotoFails = true
      await removeWithLostResponse(summary('photo-newer'))
      expect(screen.getByRole('alert')).toHaveTextContent('Could not reach the server')
      currentPhotoFails = false

      click('Remove photo')
      click('Yes, remove photo')
      await waitFor(() => expect(imageRequests().at(-1)).toContain('photo-newer/detail'))
      expect(mutations[1].operationId).toBe(mutations[0].operationId)
      expect(await screen.findByRole('img', { name: 'Photo of Pumpkin soup' })).toBeInTheDocument()
    })
  })

  it('preserves the selection and text draft across navigation without mixing meals', async () => {
    records.push({ ...soup, id: 'rice', name: 'Plain rice' })
    render(<App />)
    await openMeal()
    await choose()
    click('Edit meal')
    fireEvent.change(screen.getByLabelText('Meal name'), { target: { value: 'Best soup' } })
    fireEvent.click(screen.getByRole('button', { name: 'Account' }))
    fireEvent.click(screen.getByRole('button', { name: 'Journal' }))
    expect(screen.getByLabelText('Meal name')).toHaveValue('Best soup')
    click('Save meal')
    expect(await screen.findByText(/dinner\.jpg/)).toBeInTheDocument()

    click('Back to meals')
    await openMeal('Plain rice')
    expect(await screen.findByRole('button', { name: 'Add photo' })).toBeInTheDocument()
    expect(screen.queryByText(/dinner\.jpg/)).not.toBeInTheDocument()
    click('Back to meals')
    await openMeal('Best soup')
    expect(screen.getByText(/dinner\.jpg/)).toBeInTheDocument()
    expect(document.body).toHaveFocus()
    click('Upload photo')
    expect(await screen.findByText('Photo saved.')).toBeInTheDocument()
    expect(mutations[0].dish).toBe('soup')
  })

  it('finishes an upload that was left running and ignores repeated clicks', async () => {
    let finish!: () => void
    beforeMutation = () => new Promise<void>((resolve) => (finish = resolve))
    const { container } = render(<App />)
    await openMeal()
    await choose()
    const button = screen.getByRole('button', { name: 'Upload photo' })
    act(() => {
      button.click()
      button.click()
    })
    expect(screen.getByRole('button', { name: 'Uploading…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await waitFor(() => expect(mutations).toHaveLength(1))
    click('Back to meals')
    await act(async () => finish())
    await waitFor(() => expect(container.querySelectorAll('.dish-list img')).toHaveLength(1))
    expect(mutations).toHaveLength(1)
  })

  it('accepts HEIC without a browser type or preview', async () => {
    render(<App />)
    await openMeal()
    await choose(new File(['heic'], 'IMG_1.HEIC', { type: '' }))
    fireEvent.error(screen.getByAltText('Preview of your selection'))
    expect(screen.getByText(/cannot preview this file/)).toHaveTextContent('IMG_1.HEIC')
    click('Upload photo')
    expect(await screen.findByText('Photo saved.')).toBeInTheDocument()
    expect(mutations[0].file?.type).toBe('image/heic')
  })

  it('rejects unusable files locally and keeps the previous selection', async () => {
    render(<App />)
    await openMeal()
    await choose()
    await choose(new File(['gif'], 'party.gif', { type: 'image/gif' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a JPEG, PNG, or HEIC photo.')
    await choose(
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.jpg', { type: 'image/jpeg' }),
    )
    expect(screen.getByRole('alert')).toHaveTextContent('larger than 5 MB')
    expect(screen.getByText(/dinner\.jpg/)).toBeInTheDocument()
    expect(mutations).toEqual([])
  })

  it('makes a full-size phone photo smaller before uploading it', async () => {
    const drawn = browserDecodes(4284, 5712)
    render(<App />)
    await openMeal()
    await choose(new File([new Uint8Array(6 * 1024 * 1024)], 'IMG_2.HEIC', { type: 'image/heic' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(drawn).toEqual({ width: 1536, height: 2048 })
    expect(blobUrls.size).toBe(1)
    click('Upload photo')
    expect(await screen.findByText('Photo saved.')).toBeInTheDocument()
    expect(mutations[0].file).toMatchObject({ name: 'IMG_2.jpg', type: 'image/jpeg' })
    expect(await readText(mutations[0].file!)).toBe('smaller')
  })

  it('uploads a photo that is already small enough unchanged', async () => {
    browserDecodes(1200, 900)
    render(<App />)
    await openMeal()
    await choose()
    click('Upload photo')
    expect(await screen.findByText('Photo saved.')).toBeInTheDocument()
    expect(await readText(mutations[0].file!)).toBe('image')
  })

  it('says that a photo is being prepared and blocks other photo actions meanwhile', async () => {
    let finish = () => {}
    browserDecodes(4284, 5712, new Promise((resolve) => (finish = resolve)))
    render(<App />)
    await openMeal()
    await choose()
    expect(screen.getByText('Preparing photo…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add photo' })).toBeDisabled()
    await act(async () => finish())
    expect(screen.queryByText('Preparing photo…')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upload photo' })).toBeEnabled()
  })

  it('hides photo actions while the feature is switched off', async () => {
    photosEnabled = false
    render(<App />)
    await openMeal()
    await waitFor(() => expect(requests).toContain('GET /api/v1/photos/status'))
    await act(async () => {})
    expect(screen.queryByRole('button', { name: 'Add photo' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit meal' })).toBeInTheDocument()
  })

  it('retries a busy server and offers a manual retry without hiding the meal', async () => {
    records[0].photo = summary('photo-a')
    imageFailures = [503, 0, 500]
    const { container } = render(<App />)
    await waitFor(() => expect(container.querySelectorAll('.dish-list img')).toHaveLength(1), {
      timeout: 4000,
    })
    await openMeal()
    expect(await screen.findByText('This photo could not be loaded.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pumpkin soup' })).toBeInTheDocument()
    click('Try loading again')
    expect(await screen.findByRole('img', { name: 'Photo of Pumpkin soup' })).toBeInTheDocument()
  })

  it('refreshes a photo that was replaced elsewhere', async () => {
    records[0].photo = summary('photo-a')
    render(<App />)
    await screen.findByRole('button', { name: 'Pumpkin soup' })
    await waitFor(() => expect(imageRequests()).toHaveLength(1))
    records = [{ ...soup, photo: summary('photo-b') }]
    imageFailures = [404]
    await openMeal()
    expect(await screen.findByRole('img', { name: 'Photo of Pumpkin soup' })).toBeInTheDocument()
    expect(imageRequests().at(-1)).toContain('photo-b/detail')
  })

  it('discards pending files and image data on sign out', async () => {
    records[0].photo = summary('photo-a')
    render(<App />)
    await openMeal()
    await screen.findByRole('img', { name: 'Photo of Pumpkin soup' })
    await choose()
    expect(blobUrls.size).toBe(2)
    click('Account')
    click('Sign out')
    await screen.findByRole('button', { name: 'Sign in' })
    expect(blobUrls.size).toBe(0)
  })
})

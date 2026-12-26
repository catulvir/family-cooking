import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import type { PhotoSummary } from './api/photos'
import type { Recipe } from './api/recipes'
import type { Dish } from './api/dishes'

const summary = (id: string): PhotoSummary => ({
  id,
  width: 1600,
  height: 900,
  thumbnailWidth: 320,
  thumbnailHeight: 180,
})
const soup: Recipe = {
  id: 'soup',
  name: 'Family soup',
  servings: 4,
  notes: null,
  ingredients: [
    { name: 'Pumpkin', quantity: '1', unit: 'kg' },
    { name: 'Salt', quantity: null, unit: null },
  ],
  instructions: [{ text: 'Chop.' }, { text: 'Cook.' }],
  createdBy: 'member-1',
  createdAt: '2026-11-14T10:00:00Z',
  updatedAt: '2026-11-14T10:00:00Z',
  version: 0,
  canEdit: true,
  tags: [],
  photo: null,
}
const lunch: Dish = {
  id: 'lunch',
  name: 'Sunday lunch',
  preparedOn: '2026-11-15',
  location: null,
  notes: null,
  createdBy: 'member-1',
  createdAt: '2026-11-15T10:00:00Z',
  updatedAt: '2026-11-15T10:00:00Z',
  canEdit: true,
  recipe: { id: 'soup', name: 'Family soup' },
  photo: null,
}

let recipes: Recipe[]
let meals: Dish[]
let photoWrites: { method: string; path: string; expectedPhotoId: string | null }[]
let recipeWrites: Record<string, unknown>[]
let lists: URLSearchParams[]
let images: string[]
let missing: Set<string>

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status })
const readText = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(reader.result as string))
    reader.readAsText(blob)
  })

async function changePhoto(recipe: Recipe, path: string, init: RequestInit) {
  const form = init.body instanceof FormData ? init.body : undefined
  const { expectedPhotoId } = JSON.parse(
    form ? await readText(form.get('request') as Blob) : (init.body as string),
  )
  photoWrites.push({ method: init.method!, path, expectedPhotoId })
  if (expectedPhotoId !== (recipe.photo?.id ?? null))
    return json({ code: 'PHOTO_CONFLICT', message: 'The photo changed.' }, 409)
  if (recipe.photo) missing.add(recipe.photo.id)
  recipe.photo = form ? summary(`photo-${photoWrites.length}`) : null
  return json({ photo: recipe.photo })
}

beforeEach(() => {
  recipes = [{ ...soup }]
  meals = [{ ...lunch }]
  photoWrites = []
  recipeWrites = []
  lists = []
  images = []
  missing = new Set()
  let urls = 0
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = () => `blob:test-${++urls}`
      static override revokeObjectURL = () => {}
    },
  )
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const { pathname: path, searchParams } = new URL(url, 'http://localhost')
      if (path === '/api/v1/auth/me')
        return json({
          email: 'member@example.com',
          role: 'MEMBER',
          status: 'ACTIVE',
          mustChangePassword: false,
        })
      if (path === '/api/v1/auth/csrf') return json({ token: 'test-csrf' })
      if (path === '/api/v1/photos/status') return json({ enabled: true, ready: true })
      if (path === '/api/v1/recipe-tags') return json({ MEAL_TYPE: [], CUISINE: [], STYLE: [] })
      if (path === '/api/v1/dishes') return json(meals)
      if (path === '/api/v1/recipes') {
        lists.push(searchParams)
        return json({
          items: recipes,
          page: Number(searchParams.get('page')),
          size: 20,
          totalElements: 40,
          totalPages: 2,
        })
      }
      if (path.startsWith('/api/v1/photos/')) {
        images.push(path)
        const id = path.split('/').at(-2)!
        return missing.has(id) ? json({ code: 'PHOTO_NOT_FOUND' }, 404) : new Response('jpeg')
      }
      const [, id, photo] = /^\/api\/v1\/recipes\/([^/]+)(\/photo)?$/.exec(path) ?? []
      const recipe = recipes.find((entry) => entry.id === id)
      if (recipe && photo)
        return init.method ? changePhoto(recipe, path, init) : json({ photo: recipe.photo })
      if (recipe && init.method === 'PUT') {
        const input = JSON.parse(init.body as string)
        recipeWrites.push(input)
        Object.assign(recipe, input, { version: recipe.version + 1 })
        return json(recipe)
      }
      if (recipe) return json(recipe)
      throw new Error(`Unexpected request: ${path}`)
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const openLibrary = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Recipes' }))
  await screen.findByRole('button', { name: 'Family soup' })
}
const openRecipe = async () => {
  await openLibrary()
  click('Family soup')
  await screen.findByRole('heading', { name: 'Ingredients' })
}
const choose = async (name = 'soup.jpg') => {
  const input = await screen.findByLabelText('Choose a recipe photo')
  const file = new File(['image'], name, { type: 'image/jpeg' })
  await act(async () => void fireEvent.change(input, { target: { files: [file] } }))
}
const thumbnails = (container: HTMLElement) =>
  waitFor(() => {
    const found = container.querySelectorAll('.photo-row .thumbnail img')
    expect(found).toHaveLength(1)
    return found
  })
const replaceElsewhere = (id: string | null) => {
  if (recipes[0].photo) missing.add(recipes[0].photo.id)
  recipes[0] = { ...recipes[0], photo: id ? summary(id) : null }
}

it('shows library thumbnails and the full photo without actions for other members', async () => {
  recipes = [{ ...soup, canEdit: false, photo: summary('photo-a') }]
  const { container } = render(<App />)
  await openLibrary()
  await thumbnails(container)
  expect(images).toEqual(['/api/v1/photos/photo-a/thumbnail'])
  click('Family soup')
  expect(await screen.findByRole('img', { name: 'Photo of Family soup' })).toBeInTheDocument()
  const section = screen.getByRole('region', { name: 'Recipe photo' })
  expect(within(section).queryByRole('button')).not.toBeInTheDocument()
})

it('updates the detail and library after changes while keeping search and page', async () => {
  const { container } = render(<App />)
  await openLibrary()
  fireEvent.change(screen.getByLabelText('Search recipes by name'), { target: { value: 'soup' } })
  click('Search')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled())
  click('Next')
  await screen.findByText('Page 2 of 2')
  click('Family soup')
  await choose()
  click('Upload photo')
  expect(await screen.findByRole('img', { name: 'Photo of Family soup' })).toBeInTheDocument()
  expect(
    within(screen.getByRole('region', { name: 'Ingredients' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual(['1 kg Pumpkin', 'Salt'])

  const requested = lists.length
  click('Back to recipes')
  await thumbnails(container)
  expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
  expect(lists).toHaveLength(requested)
  expect(lists.at(-1)!.get('q')).toBe('soup')

  click('Family soup')
  fireEvent.click(await screen.findByRole('button', { name: 'Remove photo' }))
  expect(screen.getByText(/Remove this photo from the recipe\?/)).toBeInTheDocument()
  click('Yes, remove photo')
  expect(await screen.findByText('Photo removed.')).toBeInTheDocument()
  expect(photoWrites).toEqual([
    { method: 'PUT', path: '/api/v1/recipes/soup/photo', expectedPhotoId: null },
    { method: 'DELETE', path: '/api/v1/recipes/soup/photo', expectedPhotoId: 'photo-1' },
  ])
})

it('keeps photo and text changes separate and preserves both drafts', async () => {
  render(<App />)
  await openRecipe()
  await choose()
  click('Edit recipe')
  fireEvent.change(screen.getByLabelText('Recipe name'), { target: { value: 'Best soup' } })
  click('Journal')
  click('Recipes')
  expect(screen.getByLabelText('Recipe name')).toHaveValue('Best soup')
  click('Save recipe')
  expect(await screen.findByText(/soup\.jpg/)).toBeInTheDocument()
  expect(photoWrites).toEqual([])
  click('Upload photo')
  expect(await screen.findByText('Photo saved.')).toBeInTheDocument()

  // The photo did not change the recipe version, so the next text save still succeeds.
  click('Edit recipe')
  click('Save recipe')
  expect(await screen.findByText('Recipe saved.')).toBeInTheDocument()
  expect(recipeWrites.map(({ version }) => version)).toEqual([0, 1])
  expect(recipeWrites.every((input) => !('photo' in input))).toBe(true)
  expect(await screen.findByRole('img', { name: 'Photo of Best soup' })).toBeInTheDocument()
})

it('does not overwrite a newer recipe photo', async () => {
  recipes[0].photo = summary('photo-a')
  render(<App />)
  await openRecipe()
  await choose()
  replaceElsewhere('photo-b')
  click('Upload photo')
  expect(await screen.findByRole('alert')).toHaveTextContent('Someone changed this photo')
  expect(recipes[0].photo?.id).toBe('photo-b')
  await waitFor(() => expect(images.at(-1)).toContain('photo-b/detail'))
})

it('shows a photo that another member adds after this member removed one', async () => {
  recipes[0].photo = summary('photo-a')
  const { container } = render(<App />)
  await openRecipe()
  fireEvent.click(await screen.findByRole('button', { name: 'Remove photo' }))
  click('Yes, remove photo')
  await screen.findByText('Photo removed.')
  replaceElsewhere('photo-b')
  click('Back to recipes')
  expect(container.querySelector('.photo-row .thumbnail img')).toBeNull()
  click('Family soup')
  expect(await screen.findByRole('img', { name: 'Photo of Family soup' })).toBeInTheDocument()
  expect(images.at(-1)).toContain('photo-b/detail')
})

it('recovers when a listed photo was replaced more than once elsewhere', async () => {
  recipes[0].photo = summary('photo-a')
  const { container } = render(<App />)
  await openLibrary()
  await thumbnails(container)
  replaceElsewhere('photo-b')
  click('Family soup')
  await choose()
  click('Upload photo')
  await screen.findByText('Photo saved.')
  images = []
  click('Back to recipes')
  await waitFor(() => expect(images.at(-1)).toContain('photo-1/thumbnail'))
  await thumbnails(container)
})

it('shows the recipe photo from a meal without copying it to the meal', async () => {
  recipes[0].photo = summary('photo-a')
  const { container } = render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Sunday lunch' }))
  expect(screen.getByText('No photo yet.')).toBeInTheDocument()
  click('View recipe: Family soup')
  expect(await screen.findByRole('img', { name: 'Photo of Family soup' })).toBeInTheDocument()
  // The linked view is for reading; photos are managed where the recipe is edited.
  expect(screen.queryByRole('button', { name: 'Replace photo' })).not.toBeInTheDocument()
  click('Back to meal')
  expect(container.querySelector('.photo-empty')).toBeInTheDocument()
  expect(photoWrites).toEqual([])
})

import { afterEach, expect, it, vi } from 'vitest'
import { photosApi } from './api/photos'
import { loadPhoto } from './photoLoader'

afterEach(() => vi.restoreAllMocks())

it('loads at most three images at once and drops cancelled requests', async () => {
  const finish: ((blob: Blob) => void)[] = []
  const load = vi
    .spyOn(photosApi, 'image')
    .mockImplementation(() => new Promise((resolve) => finish.push(resolve)))
  const controllers = Array.from({ length: 6 }, () => new AbortController())
  const results = controllers.map(({ signal }, index) => loadPhoto(`${index}`, 'thumbnail', signal))
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(3))

  controllers[3].abort()
  await expect(results[3]).rejects.toThrow('aborted')
  finish[0](new Blob())
  await results[0]
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(4))
  expect(load.mock.calls.map(([id]) => id)).toEqual(['0', '1', '2', '4'])

  finish.slice(1).forEach((done) => done(new Blob()))
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(5))
  finish[4](new Blob())
  await expect(Promise.all([results[1], results[2], results[4], results[5]])).resolves.toHaveLength(
    4,
  )
})

const maxBytes = 5 * 1024 * 1024
const typesByExtension: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
}
const types = new Set(Object.values(typesByExtension))

export const photoAccept = [
  ...types,
  ...Object.keys(typesByExtension).map((extension) => `.${extension}`),
].join(',')
export const photoLimits = 'JPEG, PNG, or HEIC, up to 5 MB and 24 megapixels.'

/** Early feedback only: the server decides from the decoded content. */
export function preparePhoto(file: File): File {
  // Several browsers leave the type of HEIC files empty, but the API requires one.
  const extension = file.name.split('.').at(-1)?.toLowerCase() ?? ''
  const type = types.has(file.type)
    ? file.type
    : file.type
      ? undefined
      : typesByExtension[extension]
  if (!type) throw new Error('Choose a JPEG, PNG, or HEIC photo.')
  if (file.size > maxBytes) throw new Error('This photo is larger than 5 MB. Choose a smaller one.')
  return file.type === type ? file : new File([file], file.name, { type })
}

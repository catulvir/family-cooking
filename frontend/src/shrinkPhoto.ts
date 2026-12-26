/** Leaves room above the 1600 pixels the server keeps. */
const longestSide = 2048

/**
 * Phone photos often exceed the server's size and pixel limits. Returns the original when it is
 * small enough already, or when this browser cannot open it (most cannot open HEIC).
 */
export async function shrinkPhoto(file: File, maxBytes: number): Promise<File> {
  const url = URL.createObjectURL(file)
  const canvas = document.createElement('canvas')
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const { naturalWidth, naturalHeight } = image
    const scale = Math.min(1, longestSide / Math.max(naturalWidth, naturalHeight))
    if (scale === 1 && file.size <= maxBytes) return file

    canvas.width = Math.max(1, Math.round(naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) return file
    // JPEG has no transparency; without this, transparent areas would turn black.
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88))
    if (!blob) return file
    return new File([blob], `${file.name.replace(/\.[^.]*$/, '')}.jpg`, { type: 'image/jpeg' })
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(url)
    // Safari keeps canvas memory for a while unless the canvas is emptied.
    canvas.width = canvas.height = 0
  }
}

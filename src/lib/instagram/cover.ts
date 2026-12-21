import sharp from 'sharp'

// Graph returns expiring CDN links. Keep only the normalized cover in Payload.
export async function downloadCover(input: string) {
  const url = new URL(input)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    !/\.(cdninstagram\.com|fbcdn\.net|instagram\.com)$/.test(url.hostname)
  )
    return
  const res = await fetch(url, {
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  })
  if (
    !res.ok ||
    !res.body ||
    !/^image\/(jpeg|webp|png)\b/i.test(res.headers.get('content-type') ?? '')
  )
    return
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 8 * 1024 * 1024) {
      await reader.cancel()
      return
    }
    chunks.push(value)
  }
  const image = sharp(Buffer.concat(chunks), { limitInputPixels: 20000000 })
  const { format } = await image.metadata()
  if (!['jpeg', 'webp', 'png'].includes(format)) return
  return image.rotate().resize({ width: 1080, withoutEnlargement: true }).webp().toBuffer()
}

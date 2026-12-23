import type { Payload } from 'payload'

import type { Media } from '@/payload-types'

export type GalleryImageViewModel = {
  id: number
  src: string
  sizes: Record<string, { url: string; width: number; height: number }>
  alt: string
  blurDataUrl?: string
  width: number
  height: number
}

function isMedia(value: number | Media): value is Media {
  return typeof value === 'object' && value !== null
}

export async function getGalleryImages(payload: Payload): Promise<GalleryImageViewModel[]> {
  const { docs } = await payload.find({
    collection: 'gallery-images',
    depth: 1,
    limit: 100,
    pagination: false,
    sort: 'sortOrder',
  })

  return docs.flatMap(({ id, image }) => {
    if (!isMedia(image) || !image.url || !image.width || !image.height) {
      return []
    }

    return [
      {
        id,
        src: image.url,
        sizes: Object.fromEntries(
          Object.entries(image.sizes ?? {}).flatMap(([name, size]) =>
            size?.url && size.width && size.height
              ? [[name, { url: size.url, width: size.width, height: size.height }]]
              : [],
          ),
        ),
        alt: image.alt,
        blurDataUrl: image.blurDataUrl ?? undefined,
        width: image.width,
        height: image.height,
      },
    ]
  })
}

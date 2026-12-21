import { getPayloadClient } from '@/lib/payload/client'
import { videoSource, type VideoSource } from '@/lib/video-source'
import { resolveRelationId } from '@/hooks/resolve-relation-id'
import { getDbProducts, type DBProduct } from '../catalog/dbProducts'

export type VideoCardData = {
  id: number
  title: string
  description?: string | null
  sources: VideoSource[]
  cover?: string
  portrait: boolean
  plants: { name: string; slug: string }[]
}

export const pageSize = 12

type Options = { feed: true } | { productId: number; products: DBProduct[] }

export async function getVideos(options: Options) {
  const payload = await getPayloadClient()
  const feed = 'feed' in options
  const { docs } = await payload.find({
    collection: 'videos',
    overrideAccess: false,
    where: {
      published: { equals: true },
      ...(!feed && { products: { equals: options.productId } }),
    },
    sort: ['-publishedAt', '-id'],
    depth: 0,
    pagination: false,
    limit: 0,
  })

  const ids = [
    ...new Set(
      docs.flatMap((doc) => doc.products?.map(resolveRelationId) ?? []).filter((id) => id !== null),
    ),
  ]
  const coverIds = [
    ...new Set(docs.map((doc) => resolveRelationId(doc.cover)).filter((id) => id !== null)),
  ]
  const [products, covers] = await Promise.all([
    !feed
      ? options.products
      : ids.length
        ? getDbProducts(payload, { itemIds: ids, searchPreview: true })
        : [],
    coverIds.length
      ? payload
          .find({
            collection: 'media',
            overrideAccess: false,
            depth: 0,
            pagination: false,
            where: { id: { in: coverIds } },
            // Payload needs the filename to build the original URL for covers smaller than size S.
            select: { sizes: true, filename: true, url: true, width: true, height: true },
          })
          .then((result) => result.docs)
      : [],
  ])
  const coverById = new Map(covers.map((image) => [image.id, image]))
  const byId = new Map(products.map((product) => [product.itemId, product]))
  const videos = docs.flatMap((doc): VideoCardData[] => {
    const sources = [videoSource(doc.instagram), videoSource(doc.tiktok)].filter(
      (source) => source !== null,
    )
    if (!sources.length) return []
    if (sources[1]?.platform === doc.primarySource) sources.reverse()
    const linked = (doc.products ?? []).flatMap((item) => {
      const product = byId.get(resolveRelationId(item) ?? -1)
      return product ? [product] : []
    })
    const cover = coverById.get(resolveRelationId(doc.cover) ?? -1)
    const fallback = linked.flatMap((product) =>
      product.variants.flatMap((variant) => variant.pots.flatMap((pot) => pot.images)),
    )[0]
    const url = cover?.sizes?.s?.url || cover?.url || fallback?.sizes?.s?.url || fallback?.url
    return [
      {
        id: doc.id,
        title: doc.title,
        description: doc.description,
        sources,
        portrait: !!(
          cover?.width &&
          cover.height &&
          Math.abs(cover.width / cover.height - 9 / 16) < 0.01
        ),
        cover: url ? new URL(url, 'https://underwood.by').pathname : undefined,
        plants: linked.map(({ name, slug }) => ({ name, slug })),
      },
    ]
  })
  return { videos, totalPages: Math.ceil(videos.length / pageSize) }
}

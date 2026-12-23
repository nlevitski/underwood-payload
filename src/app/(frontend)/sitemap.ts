import type { MetadataRoute } from 'next'

import { getArticles } from '@/collections/Articles/fetchers'
import { getPayloadClient } from '@/lib/payload/client'
import { absoluteURL } from '@/lib/seo/metadata'

import { videoSource } from '@/lib/video-source'
import { pageSize } from './videos/getVideos'
import { catalogSections, catalogPaths } from './catalog/catalogSections'
import { getDbProducts } from './catalog/dbProducts'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getPayloadClient()
  const [articles, products, videos] = await Promise.all([
    getArticles(),
    getDbProducts(payload),
    payload.find({
      pagination: false,
      limit: 0,
      depth: 0,
      select: { instagram: true, tiktok: true },
      collection: 'videos',
      overrideAccess: false,
      where: { published: { equals: true } },
    }),
  ])

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteURL('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteURL('/blog'), changeFrequency: 'weekly', priority: 0.8 },
    { url: absoluteURL('/about'), changeFrequency: 'monthly', priority: 0.6 },
    { url: absoluteURL('/gallery'), changeFrequency: 'monthly', priority: 0.6 },
    { url: absoluteURL('/contacts'), changeFrequency: 'monthly', priority: 0.5 },
  ]

  const playable = videos.docs.filter(
    ({ instagram, tiktok }) => videoSource(instagram) || videoSource(tiktok),
  )
  for (let page = 1; page <= Math.ceil(playable.length / pageSize); page++) {
    staticRoutes.push({
      url: absoluteURL(page === 1 ? '/videos' : `/videos?page=${page}`),
      changeFrequency: 'weekly',
      priority: 0.7,
    })
  }

  const categoryRoutes: MetadataRoute.Sitemap = catalogPaths(
    catalogSections(products),
    products.length,
  ).map((path) => ({
    // Next serializes loc verbatim. Escape query separators for XML.
    url: absoluteURL(path).replaceAll('&', '&amp;'),
    changeFrequency: 'daily',
    priority: 0.9,
  }))

  const productRoutes: MetadataRoute.Sitemap = products.map((product) => ({
    url: absoluteURL(`/catalog/${product.slug}`),
    lastModified: product.updatedAt,
    changeFrequency: 'weekly',
    priority: 0.8,
  }))

  const articleRoutes: MetadataRoute.Sitemap = articles.map((article) => ({
    url: absoluteURL(`/blog/${article.slug}`),
    lastModified: article.updatedAt,
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  return [...staticRoutes, ...categoryRoutes, ...productRoutes, ...articleRoutes]
}

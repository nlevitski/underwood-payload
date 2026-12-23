import type { Metadata } from 'next'
import Link from 'next/link'
import { NurseryGallery } from './NurseryGallery'

import { getGalleryImages } from '@/collections/GalleryImages/fetchers'
import { getPayloadClient } from '@/lib/payload/client'
import { getPageGlobal, getSiteSettings } from '@/globals/fetchers'
import { buildMetadata } from '@/lib/seo/metadata'

export async function generateMetadata(): Promise<Metadata> {
  const [page, settings] = await Promise.all([getPageGlobal('gallery-page'), getSiteSettings()])

  return buildMetadata({
    meta: page.meta,
    settings,
    path: '/gallery',
    fallbackTitle: page.heading,
    fallbackDescription: page.description,
  })
}

export const revalidate = 300

export default async function GalleryPage() {
  const payload = await getPayloadClient()
  const [images, page] = await Promise.all([
    getGalleryImages(payload),
    getPageGlobal('gallery-page'),
  ])

  return (
    <section className="container pt-2 pb-12 md:pt-6 md:pb-20">
      <nav aria-label="Хлебные крошки" className="mb-3 text-sm text-muted-foreground">
        <Link href="/" className="transition-colors hover:text-foreground">
          Главная
        </Link>
        <span className="mx-3">/</span>
        <span aria-current="page">{page.heading}</span>
      </nav>
      <NurseryGallery
        images={images.map(({ src, ...image }) => ({ ...image, url: src }))}
        heading={page.heading}
        description={page.description}
      />
    </section>
  )
}

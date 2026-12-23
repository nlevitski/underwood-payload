import { cache } from 'react'
import { catalogSEO, catalogSections, sectionCopy } from './catalogSections'
import type { Metadata } from 'next'

import { getPayloadClient } from '@/lib/payload/client'
import { CatalogClient } from './CatalogClient'
import { getDbProducts } from './dbProducts'
import { getPageGlobal, getSiteSettings } from '@/globals/fetchers'
import { buildMetadata } from '@/lib/seo/metadata'

const loadProducts = cache(async () => getDbProducts(await getPayloadClient(), { cardsOnly: true }))

type CatalogSearchParams = Record<string, string | string[] | undefined>

function serializeSearchParams(searchParams: CatalogSearchParams) {
  const params = new URLSearchParams()

  Object.entries(searchParams)
    .filter(([, value]) => typeof value !== 'undefined')
    .sort(([left], [right]) => left.localeCompare(right))
    .forEach(([key, value]) => {
      if (Array.isArray(value)) {
        value.forEach((entry) => params.append(key, entry))
        return
      }

      if (typeof value !== 'string') {
        return
      }

      params.set(key, value)
    })

  return params.toString()
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>
}): Promise<Metadata> {
  const [params, page, settings, products] = await Promise.all([
    searchParams,
    getPageGlobal('catalog-page'),
    getSiteSettings(),
    loadProducts(),
  ])
  const seo = catalogSEO(params, catalogSections(products), products.length)
  const copy = seo.section && sectionCopy(seo.section)
  const suffix = seo.page > 1 ? ` — страница ${seo.page}` : ''
  return buildMetadata({
    meta: copy || suffix ? { image: page.meta?.image } : page.meta,
    settings,
    path: seo.path,
    fallbackTitle: (copy ? `${copy.heading} — цены и наличие под Минском` : page.heading) + suffix,
    fallbackDescription: seo.page > 1
      ? `Страница ${seo.page}. ${copy?.description || page.description || page.heading}`
      : copy?.description ?? page.description,
    noIndex: seo.noIndex,
  })
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>
}) {
  const resolvedSearchParams = await searchParams
  const [dbProducts, page] = await Promise.all([loadProducts(), getPageGlobal('catalog-page')])

  const queryKey = serializeSearchParams(resolvedSearchParams) || 'catalog'

  return (
    <CatalogClient
      key={queryKey}
      products={dbProducts}
      heading={page.heading}
      description={page.description}
    />
  )
}

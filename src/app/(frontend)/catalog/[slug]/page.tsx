import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'
import { getBlogPosts } from '../../blog/data'
import { getVideos } from '../../videos/getVideos'
import { ProductClient } from './ProductClient'
import { CareGuideSection } from './CareGuideSection'
import { PlantCard } from '../../_components/plantCard/PlantCard'
import { getPayloadClient } from '@/lib/payload/client'
import { getDbProducts } from '../dbProducts'
import { getSiteSettings } from '@/globals/fetchers'
import { absoluteURL, buildMetadata } from '@/lib/seo/metadata'
import { JsonLd } from '@/components/JsonLd'
import { resolveProductSelection } from '../productSelection'

type ProductPageProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function selectionParams(values: Record<string, string | string[] | undefined>) {
  const params = new URLSearchParams()

  for (const key of ['size', 'age', 'pot'] as const) {
    const value = values[key]
    if (typeof value === 'string') params.set(key, value)
    else if (Array.isArray(value)) value.forEach((entry) => params.append(key, entry))
  }

  return params
}

export const revalidate = 300

const getProduct = cache(async (slug: string) => {
  const payload = await getPayloadClient()
  const [[product], products] = await Promise.all([
    getDbProducts(payload, { slug }),
    getDbProducts(payload, { cardsOnly: true }),
  ])
  if (!product) return { product: null, products, relatedArticleIds: [] }
  const { relatedArticleIds = [], ...details } = product
  return { product: details, products, relatedArticleIds }
})

export async function generateStaticParams() {
  const payload = await getPayloadClient()
  const products = await getDbProducts(payload)

  return products.map((product) => ({ slug: product.slug }))
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const [{ product }, settings] = await Promise.all([getProduct(slug), getSiteSettings()])

  if (!product) {
    return {
      title: `Растение не найдено | ${settings.siteName}`,
      robots: { index: false, follow: false },
    }
  }

  const productImage = product.variants
    .flatMap((variant) => variant.pots)
    .flatMap((pot) => pot.images)
    .find((image) => image.url && !image.url.includes('-placeholder-'))?.url

  return buildMetadata({
    meta: product.meta,
    settings,
    path: `/catalog/${product.slug}`,
    fallbackTitle: product.name,
    fallbackDescription: product.description,
    fallbackImage: productImage,
  })
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const [{ product, products, relatedArticleIds }, settings] = await Promise.all([getProduct(slug), getSiteSettings()])

  if (!product) {
    notFound()
  }

  const [{ videos }, articles] = await Promise.all([
    getVideos({ productId: product.itemId, products }),
    getBlogPosts(relatedArticleIds),
  ])
  const selectedQuery = selectionParams(query)
  const pots = product.variants.flatMap((variant) => variant.pots)
  const prices = pots.map((pot) => pot.price)
  const firstImage = pots.flatMap((pot) => pot.images).find((image) => image.url && !image.url.includes('-placeholder-'))?.url
  const productImage = firstImage
    ? absoluteURL(firstImage)
    : undefined
  const productURL = absoluteURL(`/catalog/${product.slug}`)
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    category: product.category,
    url: productURL,
    ...(productImage ? { image: productImage } : {}),
    brand: {
      '@type': 'Brand',
      name: settings.siteName,
    },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'BYN',
      lowPrice: Math.min(...prices),
      highPrice: Math.max(...prices),
      offerCount: prices.length,
      url: productURL,
      seller: {
        '@type': 'Organization',
        name: settings.siteName,
      },
      availability: pots.some((pot) => pot.inStock)
        ? 'https://schema.org/InStock'
        : 'https://schema.org/PreOrder',
    },
  }
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: absoluteURL('/') },
      { '@type': 'ListItem', position: 2, name: 'Каталог', item: absoluteURL('/catalog') },
      { '@type': 'ListItem', position: 3, name: product.name, item: productURL },
    ],
  }

  // Get similar products from the same category (max 4, excluding current product)
  const similarProducts = products
    .filter((p) => p.categoryKey === product.categoryKey && p.slug !== product.slug)
    .slice(0, 4)

  return (
    <>
      <JsonLd data={productJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <section className="py-6 border-b border-border">
        <div className="container">
          <nav className="text-sm text-muted-foreground flex items-center gap-2">
            <Link href="/" className="hover:text-foreground transition-colors">
              Главная
            </Link>
            <span>/</span>
            <Link href="/catalog" className="hover:text-foreground transition-colors">
              Каталог
            </Link>
            <span>/</span>
            <span className="text-foreground">{product.name}</span>
          </nav>
        </div>
      </section>

      <section className="py-12">
        <div className="container">
          <Button variant="ghost" asChild className="mb-6 -ml-3">
            <Link href="/catalog">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Назад в каталог
            </Link>
          </Button>

          <ProductClient
            key={product.slug}
            product={product}
            phone={settings.phone}
            initialSelection={resolveProductSelection(product, selectedQuery)}
            selectionQuery={selectedQuery.toString()}
          />
        </div>
      </section>

      <CareGuideSection product={product} videos={videos} articles={articles} />

      {similarProducts.length > 0 && (
        <section className="py-12 bg-background">
          <div className="container">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
              Похожие растения
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {similarProducts.map((similarProduct) => (
                <PlantCard key={similarProduct.slug} {...similarProduct} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  )
}

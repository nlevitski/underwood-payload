import { cache } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getSiteSettings } from '@/globals/fetchers'
import { buildMetadata } from '@/lib/seo/metadata'
import { getSocialLinks } from '@/lib/social-links'
import { VideoFeed } from './VideoFeed'
import { getVideos, pageSize } from './getVideos'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const heading = 'Видео из питомника'
const description = 'Показываем растения, делимся советами по посадке и уходу.'
const pagePath = (page: number) => (page === 1 ? '/videos' : `/videos?page=${page}`)
const load = cache(
  async (pageParam: string | string[] | undefined, video: string | string[] | undefined) => {
    const page = video === undefined ? pageNumber(pageParam) : 1
    if (video !== undefined && (typeof video !== 'string' || !/^[1-9]\d*$/.test(video))) notFound()
    const result = await getVideos({ feed: true })
    if (page > 1 && page > result.totalPages) notFound()
    const start =
      video === undefined
        ? (page - 1) * pageSize
        : result.videos.findIndex((item) => String(item.id) === video)
    if (start < 0) notFound()
    return {
      ...result,
      start,
      page: Math.floor(start / pageSize) + 1,
      selected: video === undefined ? undefined : result.videos[start],
    }
  },
)
function pageNumber(value: string | string[] | undefined) {
  if (value === undefined) return 1
  if (typeof value !== 'string' || !/^[1-9]\d{0,6}$/.test(value)) notFound()
  return Number(value)
}

export async function generateMetadata({ searchParams }: Props) {
  const params = await searchParams
  const [settings, { videos, page, selected }] = await Promise.all([
    getSiteSettings(),
    load(params.page, params.video),
  ])
  return buildMetadata({
    settings,
    path: selected ? `/videos?video=${selected.id}` : pagePath(page),
    noIndex: !!selected || videos.length === 0,
    fallbackTitle: selected?.title ?? (page === 1 ? heading : `${heading} — страница ${page}`),
    fallbackImage: selected?.cover,
    fallbackDescription: selected?.description || (page > 1 ? `Страница ${page}. ${description}` : description),
  })
}

export default async function VideoPage({ searchParams }: Props) {
  const params = await searchParams
  const { videos, totalPages, start, page } = await load(params.page, params.video)
  if (videos.length) {
    return (
      <>
        <h1 className="sr-only">{heading}</h1>
        <VideoFeed key={start} videos={videos} start={start} />
        {totalPages > 1 && (
          <nav aria-label="Страницы ленты" className="sr-only focus-within:not-sr-only">
            {page > 1 && <Link href={pagePath(page - 1)}>← Назад</Link>}
            {page < totalPages && <Link href={pagePath(page + 1)}>Далее →</Link>}
          </nav>
        )}
      </>
    )
  }
  const links = getSocialLinks(await getSiteSettings())
  return (
    <>
      <section className="bg-cream-dark py-6 sm:py-11">
        <div className="container">
          <nav className="mb-4 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">
              Главная
            </Link>
            <span className="mx-2">/</span>Видео
          </nav>
          <h1 className="text-3xl font-bold md:text-4xl">{heading}</h1>
          <p className="mt-3 text-muted-foreground sm:text-lg">{description}</p>
        </div>
      </section>
      <section aria-label="Лента видео" className="container py-6 sm:py-10">
        <div className="rounded-2xl border bg-card p-8 text-center">
          <h2 className="text-xl font-semibold">Готовим первые видео для сайта</h2>
          <div className="mt-4 flex flex-wrap justify-center gap-5 text-forest">
            {links.map((link) => (
              <a
                key={link.platform}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                {link.label} ↗
              </a>
            ))}
            <Link className="underline" href="/catalog">
              Каталог растений
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}

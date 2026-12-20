import { cache } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getSiteSettings } from '@/globals/fetchers'
import { buildMetadata } from '@/lib/seo/metadata'
import { getSocialLinks } from '@/lib/social-links'
import { VideoGrid } from './VideoGrid'
import { getVideos } from './getVideos'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const heading = 'Видео из питомника'
const description = 'Показываем растения, делимся советами по посадке и уходу.'
const pagePath = (page: number) => (page === 1 ? '/videos' : `/videos?page=${page}`)
const load = cache(async (page: number) => {
  const result = await getVideos({ page })
  if (page > 1 && !result.videos.length) notFound()
  return result
})
function pageNumber(value: string | string[] | undefined) {
  if (value === undefined) return 1
  if (typeof value !== 'string' || !/^[1-9]\d{0,6}$/.test(value)) notFound()
  return Number(value)
}

export async function generateMetadata({ searchParams }: Props) {
  const page = pageNumber((await searchParams).page)
  const [settings, { videos }] = await Promise.all([getSiteSettings(), load(page)])
  return buildMetadata({
    settings,
    path: pagePath(page),
    noIndex: videos.length === 0,
    fallbackTitle: page === 1 ? heading : `${heading} — страница ${page}`,
    fallbackDescription: description,
  })
}

export default async function VideoPage({ searchParams }: Props) {
  const page = pageNumber((await searchParams).page)
  const { videos, totalPages } = await load(page)
  const links = videos.length ? [] : getSocialLinks(await getSiteSettings())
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
        {videos.length ? (
          <VideoGrid videos={videos} />
        ) : (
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
        )}
        {totalPages > 1 && (
          <nav aria-label="Страницы ленты" className="mt-10 flex justify-center gap-5 text-forest">
            {page > 1 && <Link href={pagePath(page - 1)}>← Назад</Link>}
            <span>
              {page} из {totalPages}
            </span>
            {page < totalPages && <Link href={pagePath(page + 1)}>Далее →</Link>}
          </nav>
        )}
      </section>
    </>
  )
}

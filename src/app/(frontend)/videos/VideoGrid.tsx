'use client'

import { Dialog } from 'radix-ui'
import { ArrowUpRight, Play, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import type { VideoCardData } from './getVideos'
import { VideoEmbed, ZoomButton } from './VideoEmbed'

export function PlantLinks({ plants }: Pick<VideoCardData, 'plants'>) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {plants.map((plant) => (
        <Link
          key={plant.slug}
          className="text-forest hover:underline"
          href={`/catalog/${plant.slug}`}
        >
          {plant.name} <ArrowUpRight aria-hidden className="inline size-3.5" />
        </Link>
      ))}
    </div>
  )
}

function Player({ video }: { video: VideoCardData }) {
  const [active, setActive] = useState(0)
  const source = video.sources[active]
  const [zoomed, setZoomed] = useState(video.portrait)
  return (
    <Dialog.Content className="fixed top-1/2 left-1/2 z-[101] max-h-[94dvh] w-[min(100%,456px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl bg-background shadow-xl md:grid md:w-[min(94vw,880px)] md:grid-cols-[52%_1fr]">
      <Dialog.Close
        aria-label="Закрыть видео"
        className="absolute top-3 right-3 z-10 grid size-10 place-items-center rounded-full bg-white text-foreground shadow-sm hover:bg-accent"
      >
        <X aria-hidden className="size-5" />
      </Dialog.Close>
      {source.platform === 'instagram' && (
        <div className="absolute top-4 left-5 z-10 text-sm md:left-[55%]">
          <ZoomButton zoomed={zoomed} toggle={() => setZoomed(!zoomed)} />
        </div>
      )}
      <div className="relative mt-14 h-[min(90dvh,calc(125vw+208px),780px)] overflow-hidden md:mt-0">
        <VideoEmbed zoomed={zoomed} source={source} title={video.title} />
      </div>
      <div className="min-w-0 space-y-5 p-5 md:pt-16 md:px-8 md:pb-8">
        <Dialog.Title className="text-xl font-bold text-balance wrap-anywhere md:text-2xl">
          {video.title}
        </Dialog.Title>
        <Dialog.Description className="whitespace-pre-line text-muted-foreground wrap-anywhere">
          {video.description || 'Если ролик недоступен, откройте его в соцсети.'}
        </Dialog.Description>
        {video.sources.length > 1 && (
          <div>
            <p className="mb-2 text-sm text-muted-foreground">Смотреть через</p>
            <div className="flex flex-wrap gap-2">
              {video.sources.map((item, index) => (
                <button
                  type="button"
                  key={item.platform}
                  onClick={() => setActive(index)}
                  aria-pressed={active === index}
                  className="rounded-full bg-cream-dark px-5 py-2.5 text-sm font-semibold aria-pressed:bg-forest aria-pressed:text-white"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:underline"
        >
          Открыть в {source.label}
          <ArrowUpRight aria-hidden className="size-4" />
        </a>
        {!!video.plants.length && (
          <div className="border-t pt-4">
            <p className="mb-2 text-sm text-muted-foreground">Растения в видео</p>
            <PlantLinks plants={video.plants} />
          </div>
        )}
      </div>
    </Dialog.Content>
  )
}

export function VideoGrid({
  videos,
  compact = false,
}: {
  videos: VideoCardData[]
  compact?: boolean
}) {
  return (
    <div
      className={
        compact
          ? 'grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:gap-5 sm:p-6'
          : 'grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4 lg:gap-y-9'
      }
    >
      {videos.map((video) => (
        <article key={video.id} className="min-w-0">
          <Dialog.Root>
            <Dialog.Trigger
              className="group block w-full cursor-pointer rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest"
              aria-label={`Смотреть видео «${video.title}»`}
            >
              <span
                className={`relative grid place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-forest-light to-forest ${compact ? 'aspect-[4/5] sm:aspect-square' : 'aspect-[8/9] sm:aspect-[4/5]'}`}
              >
                {video.cover && (
                  <Image
                    fill
                    src={video.cover}
                    alt=""
                    sizes="(max-width: 640px) 48vw, 290px"
                    className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
                  />
                )}
                <span className="absolute inset-0 bg-black/10" />
                <span className="absolute top-2.5 left-2.5 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white sm:top-3.5 sm:left-3.5">
                  {video.sources[0].label}
                </span>
                <span className="relative grid size-10 place-items-center rounded-full bg-white/95 text-forest shadow-sm sm:size-14">
                  <Play aria-hidden className="ml-0.5 size-4 fill-current sm:size-5" />
                </span>
              </span>
              <span className="mt-2.5 block text-sm leading-tight font-bold text-balance wrap-anywhere group-hover:text-forest sm:text-lg">
                {video.title}
              </span>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/60" />
              <Player video={video} />
            </Dialog.Portal>
          </Dialog.Root>
          {!compact && !!video.plants.length && (
            <div className="mt-2 text-xs sm:text-sm">
              <PlantLinks plants={video.plants} />
            </div>
          )}
        </article>
      ))}
    </div>
  )
}

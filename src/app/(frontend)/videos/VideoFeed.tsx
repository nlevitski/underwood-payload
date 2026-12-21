'use client'

import { ArrowDown, ArrowUp, ArrowUpRight, Check, Link2, X } from 'lucide-react'
import Image from 'next/image'
import { Dialog } from 'radix-ui'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PlantLinks } from './VideoGrid'
import { VideoEmbed, ZoomButton } from './VideoEmbed'
import type { VideoCardData } from './getVideos'
import { videoCaption } from './video-caption'
import './feed.css'

function CopyVideoLink({ id }: { id: number }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copy() {
    const link = new URL('/videos?video=' + id, window.location.origin).href
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      window.prompt('Скопируйте ссылку на видео', link)
    }
  }

  const label = copied ? 'Ссылка скопирована' : 'Скопировать ссылку на видео'
  const Icon = copied ? Check : Link2
  return (
    <button
      type="button"
      className="feed-copy bg-accent text-forest"
      aria-label={label}
      title={label}
      onClick={copy}
    >
      <Icon aria-hidden size={21} />
    </button>
  )
}

function Details({ video }: { video: VideoCardData }) {
  const caption = videoCaption(video)
  return (
    <Dialog.Root>
      <Dialog.Trigger className="block w-full text-left hover:text-forest">
        <span className="feed-title font-bold wrap-anywhere">{video.title}</span>
        {caption && (
          <span className="feed-caption text-muted-foreground wrap-anywhere">{caption}</span>
        )}
        <span className="mt-1 block text-xs font-medium text-forest underline underline-offset-2">
          {video.plants.length ? 'Подробнее и растения в видео' : 'Подробнее'}
        </span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-[101] max-h-[85dvh] w-[min(92vw,480px)] -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-auto overscroll-contain rounded-2xl bg-background p-6 wrap-anywhere">
          <Dialog.Close
            aria-label="Закрыть"
            className="absolute top-3 right-3 grid size-10 place-items-center rounded-full hover:bg-accent"
          >
            <X aria-hidden />
          </Dialog.Close>
          <Dialog.Title className="pr-10 text-xl font-bold">{video.title}</Dialog.Title>
          <Dialog.Description className="whitespace-pre-line text-muted-foreground">
            {caption || 'Видео из питомника'}
          </Dialog.Description>
          {!!video.plants.length && <PlantLinks plants={video.plants} />}
          {video.sources.map((source) => (
            <a
              key={source.platform}
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block font-medium text-forest"
            >
              Открыть в {source.label} ↗
            </a>
          ))}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function VideoFeed({ videos, start }: { videos: VideoCardData[]; start: number }) {
  const feed = useRef<HTMLElement>(null)
  const [index, setIndex] = useState(start)
  const [platform, setPlatform] = useState(0)
  const [zoomPreference, setZoomPreference] = useState<boolean>()
  const layoutHeight = useRef(0)
  const count = videos.length
  const video = videos[index]
  const source = video.sources[platform]
  const zoomed = zoomPreference ?? video.portrait
  const multiple = count > 1
  const hasPrevious = index > 0
  const hasNext = index < count - 1

  // Give each video a fixed snap point. Only the active slide mounts a player.
  useLayoutEffect(() => {
    const element = feed.current
    if (!element || !multiple) return
    const alignPlayer = () => {
      layoutHeight.current = element.clientHeight
      element.scrollTop = index * element.getBoundingClientRect().height
    }
    element.dataset.ready = 'true'
    alignPlayer()
    const observer = new ResizeObserver(alignPlayer)
    observer.observe(element)
    return () => observer.disconnect()
  }, [index, multiple])

  const navigate = useCallback(
    (step: -1 | 1) => {
      const element = feed.current
      if (!element || (step === -1 ? !hasPrevious : !hasNext)) return
      element.scrollTo({
        top: (index + step) * element.getBoundingClientRect().height,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
    },
    [index, hasPrevious, hasNext],
  )

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        document.querySelector('[role="dialog"]')
      )
        return
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
      event.preventDefault()
      navigate(event.key === 'ArrowUp' ? -1 : 1)
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [navigate])

  function onScroll() {
    const element = feed.current
    if (!element || !multiple || !element.clientHeight) return
    // A resize can re-snap to the old neighbour before ResizeObserver recenters the list.
    if (element.clientHeight !== layoutHeight.current) return
    const height = element.getBoundingClientRect().height
    const target = Math.round(element.scrollTop / height)
    if (target === index || target < 0 || target >= count) return
    if (Math.abs(element.scrollTop - target * height) > 1) return
    setPlatform(0)
    setIndex(target)
    const url = new URL(window.location.href)
    url.searchParams.delete('page')
    url.searchParams.set('video', String(videos[target].id))
    window.history.replaceState(null, '', url)
  }

  function preview(item: VideoCardData) {
    return (
      <>
        <div className="feed-player">
          {item.cover && (
            <Image fill src={item.cover} alt="" sizes="460px" className="object-contain" />
          )}
        </div>
        <div className="feed-title font-bold wrap-anywhere">{item.title}</div>
      </>
    )
  }

  const active = (
    <>
      <div className="feed-player">
        <VideoEmbed zoomed={zoomed} title={video.title} source={source} />
      </div>
      <div className="feed-info">
        <div className="feed-text min-w-0" aria-live="polite" aria-atomic="true">
          <div className="feed-counter">
            <span className="feed-eyebrow">Видео из питомника</span>
            <span>
              {index + 1} / {count}
            </span>
            <div className="feed-links">
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="feed-link">
                <span className="feed-open">Открыть в</span> {source.label}{' '}
                <ArrowUpRight aria-hidden size={16} />
              </a>
              {source.platform === 'instagram' && (
                <ZoomButton zoomed={zoomed} toggle={() => setZoomPreference(!zoomed)} />
              )}
            </div>
            {video.sources.length > 1 && (
              <button
                className="feed-switch"
                type="button"
                onClick={() => setPlatform(1 - platform)}
              >
                В {video.sources[1 - platform].label}
              </button>
            )}
          </div>
          <Details key={video.id} video={video} />
          {!!video.plants.length && (
            <div className="feed-plants">
              <PlantLinks plants={video.plants} />
            </div>
          )}
        </div>
        <div className="feed-actions">
          <CopyVideoLink id={video.id} />
          {multiple && (
            <>
              <button
                type="button"
                aria-label="Предыдущее видео"
                disabled={!hasPrevious}
                className="bg-accent text-forest"
                onClick={() => navigate(-1)}
              >
                <ArrowUp aria-hidden size={22} />
              </button>
              <button
                type="button"
                aria-label="Следующее видео"
                disabled={!hasNext}
                className="bg-forest text-white"
                onClick={() => navigate(1)}
              >
                <ArrowDown aria-hidden size={22} />
              </button>
              <span>{hasNext ? 'Листайте или нажимайте ↑ ↓' : 'Конец ленты'}</span>
            </>
          )}
        </div>
      </div>
    </>
  )
  return (
    <section ref={feed} className="reel-feed" aria-label="Лента видео" onScroll={onScroll}>
      {videos.map((item, position) => (
        <article className="feed-slide" key={item.id} aria-hidden={position !== index || undefined}>
          {position === index ? active : Math.abs(position - index) === 1 && preview(item)}
        </article>
      ))}
    </section>
  )
}

'use client'

import { Maximize, Minimize } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import type { VideoSource } from '@/lib/video-source'

export function ZoomButton({ zoomed, toggle }: { zoomed: boolean; toggle: () => void }) {
  const Icon = zoomed ? Minimize : Maximize
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
      onClick={toggle}
      aria-pressed={zoomed}
    >
      <Icon aria-hidden size={15} />
      {zoomed ? 'Целиком' : 'Увеличить'}
    </button>
  )
}

export function VideoEmbed({
  source,
  title,
  zoomed,
  fill = false,
}: {
  source: VideoSource
  title: string
  zoomed: boolean
  fill?: boolean
}) {
  const ref = useRef<HTMLIFrameElement>(null)

  useLayoutEffect(() => {
    const frame = ref.current
    const slot = frame?.parentElement
    if (!frame || !slot) return
    const instagram = source.platform === 'instagram'
    // The uncaptioned Instagram post includes a header and actions around a 4:5 player.
    // Use this estimate until the actual post reports its height.
    let width = 0
    let height = 0
    const fit = () => {
      const w = slot.clientWidth
      const h = slot.clientHeight
      if (!w || !h) return
      const available = instagram ? (h - 208) * 0.8 : (h * 9) / 16
      const nextWidth = Math.max(320, Math.min(w, Math.floor(available)))
      if (width !== nextWidth) {
        width = nextWidth
        height = Math.ceil(instagram ? width * 1.25 + 208 : (width * 16) / 9)
      }
      frame.style.width = width + 'px'
      frame.style.height = height + 'px'
      // Zoom the existing player in place so changing the view doesn't restart playback.
      // Keep the full post available for Instagram's own controls and other aspect ratios.
      // Stay just inside Instagram's rounded poster so its black corners don't show through.
      const inset = 2
      const mediaTop = 54 + inset
      const mediaHeight = Math.round(width * 1.25) - 2 * inset
      const mediaWidth = Math.round((mediaHeight * 9) / 16) - 2
      const crop = instagram && zoomed && height > mediaHeight + mediaTop
      const fitMedia = fill ? Math.max : Math.min
      const scale = crop
        ? fitMedia(w / mediaWidth, h / mediaHeight)
        : Math.min(1, w / width, h / height)
      const offset = crop ? (height - mediaHeight) / 2 - mediaTop : 0
      frame.style.clipPath =
        crop && !fill
          ? `inset(${mediaTop}px ${(width - mediaWidth) / 2}px ${height - mediaHeight - mediaTop}px round 16px)`
          : 'none'
      frame.style.transform = `translate(-50%, -50%) scale(${scale}) translateY(${offset}px)`
    }
    const measure = (event: MessageEvent) => {
      if (event.origin !== 'https://www.instagram.com' || event.source !== frame.contentWindow)
        return
      if (typeof event.data !== 'string' || event.data.length > 1024) return
      try {
        const message = JSON.parse(event.data)
        const value = message?.details?.height
        if (
          message?.type === 'MEASURE' &&
          Number.isFinite(value) &&
          value >= 200 &&
          value <= 1600
        ) {
          height = Math.ceil(value)
          fit()
        }
      } catch {
        // Other player events need not be JSON.
      }
    }
    const observer = new ResizeObserver(fit)
    observer.observe(slot)
    fit()
    if (instagram) window.addEventListener('message', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('message', measure)
    }
  }, [source, zoomed, fill])

  return (
    <iframe
      ref={ref}
      key={source.embed}
      src={source.embed}
      title={`${title} — ${source.label}`}
      className="absolute top-1/2 left-1/2 h-full w-full rounded-2xl border-0 bg-white"
      allow="fullscreen; picture-in-picture; encrypted-media"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  )
}

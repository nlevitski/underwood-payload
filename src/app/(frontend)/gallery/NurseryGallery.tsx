'use client'

import { ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { Swiper, SwiperSlide } from 'swiper/react'
import type { Swiper as SwiperInstance } from 'swiper'
import { usePhotoGallery } from '../_components/productImageSlider/usePhotoGallery'
import type { GalleryPhoto } from '../_components/productImageSlider/productGallery'
import 'swiper/css'
import './gallery.css'

type Props = {
  heading: string
  description: string
  images: (GalleryPhoto & { id: number; blurDataUrl?: string })[]
}

export function NurseryGallery({ images, heading, description }: Props) {
  const [index, setIndex] = useState(0)
  const slider = useRef<SwiperInstance | null>(null)
  const rail = useRef<HTMLDivElement>(null)
  const { openGallery, opening, photoButtons } = usePhotoGallery(
    images,
    heading,
    (i) => slider.current?.slideTo(i, 0),
    true,
  )

  useEffect(() => {
    const list = rail.current
    const item = list?.children[index] as HTMLElement | undefined
    if (!list || !item) return
    // Keep the active thumbnail in view without scrolling the page behind PhotoSwipe.
    const left = item.offsetLeft - 4
    const top = item.offsetTop - 4
    list.scrollLeft = Math.max(
      left + item.offsetWidth + 8 - list.clientWidth,
      Math.min(left, list.scrollLeft),
    )
    list.scrollTop = Math.max(
      top + item.offsetHeight + 8 - list.clientHeight,
      Math.min(top, list.scrollTop),
    )
  }, [index])

  return (
    <div
      className="nursery-gallery"
      onKeyDown={(event) => {
        if (event.altKey || event.metaKey || event.ctrlKey) return
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        const next = index + (event.key === 'ArrowLeft' ? -1 : 1)
        if (!images[next]) return
        slider.current?.slideTo(next)
        if (rail.current?.contains(event.target as Node)) {
          ;(rail.current.children[next] as HTMLElement).focus({ preventScroll: true })
        } else if (photoButtons.current[index] === event.target) {
          photoButtons.current[next]?.focus({ preventScroll: true })
        }
      }}
    >
      <div>
        <h1 className="text-3xl font-bold md:text-4xl">{heading}</h1>
        <p className="mt-2 text-muted-foreground">{description}</p>
      </div>
      {!images.length ? (
        <p className="col-span-full py-12 text-center text-muted-foreground">
          Фотографии скоро появятся.
        </p>
      ) : (
        <>
          <div className="nursery-stage relative overflow-hidden rounded-2xl bg-cream-dark has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-forest">
            <Swiper
              className="h-full w-full"
              onSwiper={(swiper) => {
                slider.current = swiper
              }}
              onSlideChange={(swiper) => setIndex(swiper.activeIndex)}
            >
              {images.map((image, i) => (
                <SwiperSlide key={image.id} aria-hidden={i !== index}>
                  <a
                    href={image.url}
                    draggable={false}
                    aria-haspopup="dialog"
                    aria-label={`Открыть фото ${i + 1} на весь экран`}
                    tabIndex={i === index ? 0 : -1}
                    ref={(el) => {
                      photoButtons.current[i] = el
                    }}
                    className="absolute inset-0 cursor-zoom-in focus-visible:outline-none"
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey) return
                      event.preventDefault()
                      if (!event.detail || slider.current?.allowClick !== false) void openGallery(i)
                    }}
                  >
                    {Math.abs(i - index) <= 1 && (
                      <Image
                        fill
                        src={image.url}
                        alt={image.alt}
                        draggable={false}
                        sizes="(min-width: 1280px) 812px, (min-width: 1024px) 65vw, 100vw"
                        loading={i === index ? 'eager' : 'lazy'}
                        className="object-cover sm:object-contain"
                        placeholder={image.blurDataUrl ? 'blur' : 'empty'}
                        blurDataURL={image.blurDataUrl}
                      />
                    )}
                  </a>
                </SwiperSlide>
              ))}
            </Swiper>
            {opening && (
              <LoaderCircle
                aria-hidden
                className="pointer-events-none absolute inset-0 z-10 m-auto text-white motion-safe:animate-spin"
              />
            )}
          </div>
          <div ref={rail} role="group" aria-label="Миниатюры фотографий" className="nursery-thumbs">
            {images.map((image, i) => (
              <a
                key={image.id}
                href={image.url}
                aria-label={`Показать фото ${i + 1}`}
                aria-current={index === i ? 'true' : undefined}
                className="relative overflow-hidden rounded-lg outline-offset-2 transition-opacity hover:opacity-85 aria-current:outline-2 aria-current:outline-forest focus-visible:ring-2 focus-visible:ring-forest"
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return
                  event.preventDefault()
                  slider.current?.slideTo(i, Math.abs(i - index) > 1 ? 0 : undefined)
                }}
              >
                <Image
                  fill
                  alt=""
                  src={image.sizes?.xs?.url || image.url}
                  sizes="(min-width: 1024px) 122px, 76px"
                  className="object-cover"
                  unoptimized={!!image.sizes?.xs?.url}
                />
              </a>
            ))}
          </div>
          <div className="nursery-controls flex items-center gap-2.5 text-forest">
            <span
              aria-live="polite"
              aria-atomic="true"
              className="mr-auto font-medium tabular-nums lg:mr-5"
            >
              {index + 1}
              <span className="mx-2">/</span>
              {images.length}
            </span>
            <button
              type="button"
              aria-label="Предыдущее фото"
              disabled={!index}
              onClick={() => slider.current?.slidePrev()}
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              aria-label="Следующее фото"
              disabled={index === images.length - 1}
              onClick={() => slider.current?.slideNext()}
            >
              <ChevronRight size={22} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

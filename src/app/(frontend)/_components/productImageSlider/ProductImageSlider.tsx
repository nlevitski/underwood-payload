'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { LoaderCircle, Maximize } from 'lucide-react'
import type PhotoSwipe from 'photoswipe'
import type { SliderImage } from './productGallery'
import { useEffect, useRef, useState } from 'react'
import { A11y } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import type { Swiper as SwiperInstance } from 'swiper'

import 'swiper/css'
import './product-image-slider.css'

type ProductImageSliderProps = {
  images: SliderImage[]
  fallbackImage: string
  productName: string
  priority?: boolean
  imageLoading?: 'eager' | 'lazy'
  sizes: string
  compact?: boolean
  href?: string
}

export function ProductImageSlider(props: ProductImageSliderProps) {
  const slideKey = props.images.map((image) => image.id).join(':')
  return <Slider key={slideKey} {...props} />
}

function Slider({
  images,
  fallbackImage,
  productName,
  priority = false,
  imageLoading = 'lazy',
  sizes,
  compact = false,
  href,
}: ProductImageSliderProps) {
  const router = useRouter()
  const swiperRef = useRef<SwiperInstance | null>(null)
  const [lockedIndex, setLockedIndex] = useState(0)
  const [visibleIndex, setVisibleIndex] = useState(0)
  const slides =
    images.length > 0 ? images : [{ id: -1, url: fallbackImage, alt: productName, blurDataUrl: '' }]

  const gallery = useRef<PhotoSwipe | null>(null)
  const pending = useRef(false)
  const [opening, setOpening] = useState(false)

  useEffect(
    () => () => {
      pending.current = false
      gallery.current?.destroy()
    },
    [],
  )

  async function openGallery() {
    if (!images.length || pending.current || gallery.current) return
    pending.current = true
    setOpening(true)
    try {
      const { createGallery } = await import('./productGallery')
      if (!pending.current || document.querySelector('.pswp')) return
      const viewer = createGallery(images, visibleIndex, productName)
      gallery.current = viewer
      viewer.on('destroy', () => {
        gallery.current = null
      })
      viewer.on('change', () => lock(viewer.currIndex))
      viewer.init()
      viewer.element?.setAttribute('aria-label', `Фотографии — ${productName}`)
      viewer.element?.setAttribute('aria-modal', 'true')
    } catch {
      if (pending.current) window.location.assign(images[visibleIndex].url)
    } finally {
      setOpening(false)
      pending.current = false
    }
  }

  const preview = (index: number) => {
    swiperRef.current?.slideTo(index)
    setVisibleIndex(index)
  }

  const lock = (index: number) => {
    setLockedIndex(index)
    preview(index)
  }

  const renderImage = (image: (typeof slides)[number], index: number) => (
    <Image
      src={image.url}
      alt={image.alt?.trim() || `${productName}, фото ${index + 1}`}
      fill
      priority={priority && index === 0}
      loading={priority && index === 0 ? undefined : imageLoading}
      placeholder={image.blurDataUrl ? 'blur' : 'empty'}
      blurDataURL={image.blurDataUrl || undefined}
      quality={compact ? 65 : 75}
      sizes={sizes}
      draggable={false}
      className="object-cover"
    />
  )

  const restoreLockedSlide = () => preview(lockedIndex)

  return (
    <div
      className="absolute inset-0 min-h-0 min-w-0 [overflow-anchor:none]"
      onMouseLeave={slides.length > 1 ? restoreLockedSlide : undefined}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) restoreLockedSlide()
      }}
      onClick={() => {
        if (swiperRef.current?.allowClick === false) return
        if (href) router.push(href)
        else void openGallery()
      }}
    >
      {images.length > 0 && (
        <button
          type="button"
          aria-label={`Открыть галерею «${productName}»`}
          aria-haspopup="dialog"
          aria-busy={opening}
          className="pointer-events-auto absolute right-2 top-2 z-20 grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-forest"
          onClick={(event) => {
            event.stopPropagation()
            void openGallery()
          }}
        >
          <span className="grid size-9 place-items-center rounded-full bg-white/15 text-white backdrop-brightness-65 hover:bg-white/25">
            {opening ? (
              <LoaderCircle aria-hidden size={17} className="motion-safe:animate-spin" />
            ) : (
              <Maximize aria-hidden size={17} />
            )}
          </span>
        </button>
      )}
      {slides.length === 1 ? (
        <div
          className={
            !href && images.length ? 'absolute inset-0 cursor-zoom-in' : 'absolute inset-0'
          }
        >
          {renderImage(slides[0], 0)}
        </div>
      ) : (
        <Swiper
          modules={[A11y]}
          slidesPerView={1}
          resistanceRatio={0.65}
          grabCursor={slides.length > 1}
          allowTouchMove={slides.length > 1}
          resizeObserver
          onSwiper={(swiper) => {
            swiperRef.current = swiper
            requestAnimationFrame(() => {
              if (!swiper.destroyed) swiper.update()
            })
          }}
          onSlideChange={(swiper) => setVisibleIndex(swiper.activeIndex)}
          onTouchEnd={(swiper) => {
            requestAnimationFrame(() => setLockedIndex(swiper.activeIndex))
          }}
          a11y={{
            enabled: true,
            containerMessage: `Фотографии товара ${productName}`,
            slideLabelMessage: '{{index}} из {{slidesLength}}',
          }}
          className={`h-full w-full min-h-0 min-w-0 ${!href && images.length ? 'cursor-zoom-in' : ''}`}
        >
          {slides.map((image, index) => (
            <SwiperSlide key={image.id} className="min-h-0 min-w-0">
              {renderImage(image, index)}
            </SwiperSlide>
          ))}
        </Swiper>
      )}

      {slides.length > 1 && (
        <div
          className={`absolute inset-x-0 bottom-0 z-20 flex ${compact ? 'gap-1 px-2' : 'gap-1.5 px-3'}`}
          role="group"
          aria-label="Выбор фотографии"
        >
          {slides.map((image, index) => {
            const isVisible = visibleIndex === index
            const isLocked = lockedIndex === index

            return (
              <button
                key={image.id}
                type="button"
                aria-pressed={isLocked}
                aria-label={`Показать фото ${index + 1} из ${slides.length}`}
                onMouseEnter={() => preview(index)}
                onFocus={() => preview(index)}
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  lock(index)
                }}
                className="group/indicator relative h-6 flex-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/50"
              >
                <span
                  className={`absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full transition-colors duration-200 ${
                    isVisible ? 'bg-white' : 'bg-white/45 group-hover/indicator:bg-white/75'
                  }`}
                />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

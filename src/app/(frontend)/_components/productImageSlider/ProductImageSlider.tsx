'use client'

import Image from 'next/image'
import { LoaderCircle } from 'lucide-react'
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
}: ProductImageSliderProps) {
  const photoButtons = useRef<(HTMLButtonElement | null)[]>([])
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

  async function openGallery(index: number) {
    if (!images.length || pending.current || gallery.current) return
    pending.current = true
    setOpening(true)
    try {
      const { createGallery } = await import('./productGallery')
      if (!pending.current || document.querySelector('.pswp')) return
      const viewer = createGallery(images, index, productName)
      gallery.current = viewer
      viewer.on('destroy', () => {
        gallery.current = null
        photoButtons.current[viewer.currIndex]?.focus({ preventScroll: true })
      })
      viewer.on('change', () => lock(viewer.currIndex))
      viewer.init()
      viewer.element?.setAttribute('aria-label', `Фотографии — ${productName}`)
      viewer.element?.setAttribute('aria-modal', 'true')
    } catch {
      if (pending.current) window.location.assign(images[index].url)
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

  const renderImage = (image: (typeof slides)[number], index: number) => {
    const photo = (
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

    if (!images.length) return photo

    return (
      <button
        ref={(button) => {
          photoButtons.current[index] = button
        }}
        type="button"
        aria-label={`Открыть галерею «${productName}»`}
        aria-haspopup="dialog"
        aria-busy={opening}
        aria-hidden={index !== visibleIndex}
        tabIndex={index === visibleIndex ? 0 : -1}
        className="absolute inset-0 cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
        onClick={(event) => {
          if (event.detail && swiperRef.current?.allowClick === false) return
          void openGallery(index)
        }}
      >
        {photo}
      </button>
    )
  }

  const restoreLockedSlide = () => {
    if (!pending.current && !gallery.current) preview(lockedIndex)
  }

  return (
    <div
      className="absolute inset-0 min-h-0 min-w-0 [overflow-anchor:none]"
      onMouseLeave={slides.length > 1 ? restoreLockedSlide : undefined}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) restoreLockedSlide()
      }}
    >
      {opening && (
        <LoaderCircle
          aria-hidden
          size={28}
          className="pointer-events-none absolute inset-0 z-10 m-auto text-white motion-safe:animate-spin"
        />
      )}
      {slides.length === 1 ? (
        renderImage(slides[0], 0)
      ) : (
        <Swiper
          modules={[A11y]}
          slidesPerView={1}
          resistanceRatio={0.65}
          resizeObserver
          onSwiper={(swiper) => {
            swiperRef.current = swiper
            requestAnimationFrame(() => {
              if (!swiper.destroyed) swiper.update()
            })
          }}
          onSlideChange={(swiper) => setVisibleIndex(swiper.activeIndex)}
          onTouchEnd={(swiper) => {
            requestAnimationFrame(() => {
              if (!swiper.destroyed) setLockedIndex(swiper.activeIndex)
            })
          }}
          a11y={{
            enabled: true,
            containerMessage: `Фотографии товара ${productName}`,
            slideLabelMessage: '{{index}} из {{slidesLength}}',
          }}
          className="h-full w-full min-h-0 min-w-0"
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
                onClick={() => lock(index)}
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

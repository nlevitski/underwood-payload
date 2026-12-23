'use client'

import type PhotoSwipe from 'photoswipe'
import { useEffect, useRef, useState } from 'react'
import type { GalleryPhoto } from './productGallery'

export function usePhotoGallery(
  images: GalleryPhoto[],
  title: string,
  onChange: (index: number) => void,
  nursery = false,
) {
  const photoButtons = useRef<(HTMLElement | null)[]>([])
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
      const viewer = createGallery(images, index, title, nursery)
      gallery.current = viewer
      viewer.on('destroy', () => {
        gallery.current = null
        photoButtons.current[viewer.currIndex]?.focus({ preventScroll: true })
      })
      viewer.on('change', () => onChange(viewer.currIndex))
      viewer.init()
      viewer.element?.setAttribute('aria-label', `Фотографии — ${title}`)
      viewer.element?.setAttribute('aria-modal', 'true')
    } catch {
      if (pending.current) window.location.assign(images[index].url)
    } finally {
      setOpening(false)
      pending.current = false
    }
  }

  return { photoButtons, opening, openGallery, gallery, pending }
}

import PhotoSwipe from 'photoswipe'
import 'photoswipe/style.css'
import './product-gallery.css'
import type { DBProduct } from '../../catalog/dbProducts'

export type SliderImage = DBProduct['variants'][number]['pots'][number]['images'][number]

export type GalleryPhoto = Pick<SliderImage, 'width' | 'height' | 'alt' | 'url'> & {
  sizes?: Record<string, { url: string; width: number; height: number }>
}

function slide(image: GalleryPhoto, productName: string) {
  const { width, height, url, sizes } = image
  // Payload may crop thumbnails to squares. Keep the original framing while zooming.
  const candidates = Object.values(sizes ?? {}).filter(
    (size) =>
      size.width > 0 &&
      size.width < width &&
      Math.abs(size.height - (size.width * height) / width) <= 1,
  )
  return {
    src: url,
    srcset: candidates.length
      ? [...candidates, { url, width }].map((size) => `${size.url} ${size.width}w`).join(', ')
      : undefined,
    width,
    height,
    alt: image.alt?.trim() || productName,
  }
}

export function createGallery(
  images: GalleryPhoto[],
  index: number,
  productName: string,
  nursery = false,
) {
  return new PhotoSwipe({
    dataSource: images.map((image) => slide(image, productName)),
    index,
    mainClass: nursery ? 'product-gallery nursery-viewer' : 'product-gallery',
    loop: !nursery,
    bgOpacity: nursery ? 1 : 0.94,
    preload: [1, 1],
    showHideAnimationType: 'none',
    returnFocus: false,
    closeTitle: 'Закрыть галерею',
    zoomTitle: 'Изменить масштаб',
    arrowPrevTitle: 'Предыдущее фото',
    arrowNextTitle: 'Следующее фото',
    errorMsg: 'Не удалось загрузить фотографию',
  })
}

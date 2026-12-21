import { ValidationError, type CollectionConfig, type FieldAccess } from 'payload'
import { invalidatePaths } from '@/hooks/revalidate-frontend.hook'
import { videoSource } from '@/lib/video-source'
import { instagramEndpoints } from '@/lib/instagram/endpoint'

const sourceAccess: Record<'read' | 'create' | 'update', FieldAccess> = {
  read: ({ req }) => !!req.user,
  create: () => false,
  update: () => false,
}

export const Videos: CollectionConfig<'videos'> = {
  slug: 'videos',
  endpoints: instagramEndpoints,
  labels: { singular: 'Видео', plural: 'Видео' },
  admin: {
    components: { beforeList: ['/components/InstagramSync#InstagramSync'] },
    useAsTitle: 'title',
    defaultColumns: ['title', 'published', 'primarySource', 'products', 'publishedAt'],
    description: 'Если ролик есть в двух соцсетях, укажите обе ссылки в одной записи.',
  },
  access: {
    read: ({ req }) => (req.user ? true : { published: { equals: true } }),
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  hooks: {
    afterChange: [() => invalidatePaths(['/videos', '/sitemap.xml'])],
    afterDelete: [() => invalidatePaths(['/videos', '/sitemap.xml'])],
    beforeValidate: [
      ({ data, originalDoc }) => {
        if (!data) return data
        for (const key of ['instagram', 'tiktok'] as const) {
          if (data[key] === undefined) continue
          const value = data[key]
          if (value === null || (typeof value === 'string' && !value.trim())) {
            data[key] = null
            continue
          }
          const source = videoSource(value)
          if (!source || source.platform !== key) {
            throw new ValidationError({
              errors: [
                { path: key, message: 'Укажите полную ссылку на публикацию по образцу ниже.' },
              ],
            })
          }
          data[key] = source.url
        }
        const merged = { ...originalDoc, ...data }
        if (!merged.instagram && !merged.tiktok) {
          throw new ValidationError({
            errors: [{ path: 'instagram', message: 'Добавьте ссылку на Instagram или TikTok.' }],
          })
        }
        if (!merged.instagram || !merged.tiktok)
          data.primarySource = merged.instagram ? 'instagram' : 'tiktok'
        return data
      },
    ],
  },
  fields: [
    { name: 'title', label: 'Название', type: 'text', required: true, maxLength: 140 },
    { name: 'description', label: 'Описание', type: 'textarea', maxLength: 1200 },
    {
      name: 'instagramCaption',
      label: 'Исходная подпись Instagram',
      type: 'textarea',
      access: sourceAccess,
      admin: { readOnly: true, condition: (data) => !!data.instagramId },
    },
    {
      name: 'instagramId',
      label: 'ID публикации Instagram',
      type: 'text',
      unique: true,
      access: sourceAccess,
      admin: { readOnly: true, position: 'sidebar', condition: (data) => !!data.instagramId },
    },
    {
      name: 'instagramSyncedAt',
      label: 'Импортировано',
      type: 'date',
      access: sourceAccess,
      admin: { readOnly: true, position: 'sidebar', condition: (data) => !!data.instagramId },
    },
    {
      name: 'instagram',
      label: 'Instagram',
      type: 'text',
      unique: true,
      admin: {
        description: 'https://www.instagram.com/reel/…/ или https://www.instagram.com/p/…/',
      },
    },
    {
      name: 'tiktok',
      label: 'TikTok',
      type: 'text',
      unique: true,
      admin: {
        description:
          'https://www.tiktok.com/@underwood.by/video/… — для короткой ссылки откройте ролик и скопируйте полный адрес.',
      },
    },
    {
      name: 'primarySource',
      label: 'Основной плеер',
      type: 'select',
      required: true,
      defaultValue: 'instagram',
      options: [
        { label: 'Instagram', value: 'instagram' },
        { label: 'TikTok', value: 'tiktok' },
      ],
      admin: { condition: (data) => Boolean(data.instagram && data.tiktok) },
    },
    {
      name: 'products',
      type: 'relationship',
      relationTo: 'product-items',
      hasMany: true,
      label: 'Растения из каталога',
      admin: { description: 'Видео появится в карточке каждого выбранного растения.' },
    },
    {
      name: 'cover',
      type: 'upload',
      relationTo: 'media',
      label: 'Обложка',
      admin: {
        description:
          'Без обложки используем фото связанного растения или фон с кнопкой воспроизведения.',
      },
    },
    {
      name: 'published',
      type: 'checkbox',
      label: 'Опубликовать',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      type: 'date',
      label: 'Дата ролика',
      required: true,
      defaultValue: () => new Date().toISOString(),
      admin: {
        position: 'sidebar',
        description: 'Новые ролики идут первыми. Видимость определяет флажок публикации.',
      },
    },
  ],
}

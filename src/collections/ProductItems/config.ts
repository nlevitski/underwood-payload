import type { CollectionConfig } from 'payload'
import { syncVariantSkusOnItemSlugChangeHook } from './hooks/sync-variant-skus.hook'
import { revalidateProduct } from '@/hooks/revalidate-frontend.hook'

export const ProductItems: CollectionConfig = {
  slug: 'product-items',
  admin: {
    useAsTitle: 'nameRu',
    defaultColumns: ['nameRu', 'name', 'slug', 'category', 'attributes', 'cares'],
  },
  fields: [
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'product-categories',
      required: true,
      index: true,
    },
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'nameRu',
      type: 'text',
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'attributes',
      type: 'relationship',
      relationTo: 'product-item-attributes',
    },
    {
      name: 'cares',
      type: 'relationship',
      relationTo: 'product-item-cares',
    },
    {
      name: 'relatedArticles',
      label: 'Связанные статьи',
      type: 'relationship',
      relationTo: 'articles',
      hasMany: true,
      maxDepth: 1,
      admin: {
        description:
          'На сайте появятся только опубликованные статьи в выбранном порядке. Оставьте поле пустым, чтобы скрыть раздел.',
      },
    },
  ],
  hooks: {
    afterChange: [syncVariantSkusOnItemSlugChangeHook, revalidateProduct],
  },
}

import { describe, expect, it, vi } from 'vitest'

import sitemap from '@/app/(frontend)/sitemap'

vi.mock('@/lib/payload/client', () => ({
  getPayloadClient: async () => ({
    find: async () => ({
      docs: Array.from({ length: 25 }, (_, i) => ({
        instagram: i < 13 ? `https://www.instagram.com/reel/ABC${i}/` : null,
      })),
    }),
  }),
}))
vi.mock('@/collections/Articles/fetchers', () => ({ getArticles: async () => [] }))
vi.mock('@/app/(frontend)/catalog/dbProducts', () => ({
  getDbProducts: async () =>
    Array.from({ length: 13 }, (_, i) => ({
      categoryKey: 'conifers',
      category: 'Хвойные',
      plantCategory: { slug: 'spruce', nameRu: 'Ель' },
      slug: `spruce-${i}`,
    })),
}))

describe('sitemap', () => {
  it('counts playable videos and escapes paginated category URLs for Next XML', async () => {
    const paths = (await sitemap()).map(({ url }) => url.replace(/^https?:\/\/[^/]+/, ''))
    expect(paths.filter((path) => path.startsWith('/videos'))).toEqual(['/videos', '/videos?page=2'])
    expect(paths).toContain('/catalog?category=spruce&amp;page=2')
    expect(paths).toContain('/catalog/spruce-12')
    expect(new Set(paths).size).toBe(paths.length)
  })
})

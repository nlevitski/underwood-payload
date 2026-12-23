import { describe, expect, it } from 'vitest'
import { catalogPaths, catalogSections, catalogSEO } from '@/app/(frontend)/catalog/catalogSections'

const sections = catalogSections(
  Array.from({ length: 13 }, () => ({
    categoryKey: 'berries' as const,
    category: 'Ягодные' as const,
    plantCategory: { slug: 'blueberry', nameRu: 'Голубика' },
  })),
)

describe('catalog indexing', () => {
  it('includes only canonical indexable pages in the sitemap', () => {
    const paths = catalogPaths(sections, 13)
    expect(paths).toHaveLength(6)
    expect(new Set(paths).size).toBe(6)
    for (const path of paths) {
      const params = Object.fromEntries(new URL(path, 'https://underwood.by').searchParams)
      expect(catalogSEO(params, sections, 13)).toMatchObject({ path, noIndex: false })
    }
    expect(catalogPaths([], 12)).toEqual(['/catalog'])
  })

  it('uses populated groups and plant categories only', () => {
    expect(sections.map((s) => s.key)).toEqual(['berries', 'blueberry'])
    expect(catalogSEO({}, sections, 13)).toMatchObject({ path: '/catalog', noIndex: false })
    expect(catalogSEO({ category: 'berries', utm_source: 'social' }, sections, 13)).toMatchObject({
      path: '/catalog?category=berries',
      noIndex: false,
    })
    expect(catalogSEO({ category: 'blueberry', page: '2' }, sections, 13)).toMatchObject({
      path: '/catalog?category=blueberry&page=2',
      noIndex: false,
    })
  })
  it('keeps filters, unknown and duplicate parameters out of the index', () => {
    for (const params of [
      { q: 'туя' },
      { category: 'unknown' },
      { category: ['berries', 'berries'] },
      { category: 'berries,conifers' },
      { page: '1' },
      { page: '3' },
      { page: '02' },
      { pot: 'P9' },
      { stock: '1' },
      { perPage: '24' },
      { priceMin: '10' },
      { sort: 'name' },
    ]) {
      expect(catalogSEO(params, sections, 13).noIndex).toBe(true)
    }
    expect(catalogSEO({ category: 'berries', stock: '1' }, sections, 13)).toMatchObject({
      path: '/catalog?category=berries',
      noIndex: true,
    })
  })
})

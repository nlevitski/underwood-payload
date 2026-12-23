import type { DBProduct } from './dbProducts'

export const defaultPageSize = 12

type Section = {
  key: string
  label: string
  parent?: string
  count: number
}

export function catalogSections(
  products: Pick<DBProduct, 'categoryKey' | 'category' | 'plantCategory'>[],
) {
  const sections = new Map<string, Section>()
  for (const product of products) {
    const key = product.categoryKey
    const group = sections.get(key) ?? { key, label: product.category, count: 0 }
    group.count++
    sections.set(key, group)
  }
  for (const {
    categoryKey,
    plantCategory: { slug, nameRu },
  } of products) {
    if (!slug || slug.includes(',') || slug.trim() !== slug) continue
    const section = sections.get(slug) ?? {
      key: slug,
      label: nameRu,
      parent: categoryKey,
      count: 0,
    }
    if (section.parent !== categoryKey) continue
    section.count++
    sections.set(slug, section)
  }
  return Array.from(sections.values())
}

export function sectionPath(key?: string, page = 1) {
  const params = new URLSearchParams()
  if (key) params.set('category', key)
  if (page > 1) params.set('page', String(page))
  return params.size ? `/catalog?${params}` : '/catalog'
}

export function catalogPaths(sections: Section[], total: number) {
  const paths = (count: number, key?: string) =>
    Array.from({ length: Math.ceil(count / defaultPageSize) }, (_, i) => sectionPath(key, i + 1))
  return [...paths(total), ...sections.flatMap(({ count, key }) => paths(count, key))]
}

export function sectionCopy(section: Section) {
  const heading = section.parent ? section.label : `${section.label} растения`
  return {
    heading,
    description: section.count === 1
      ? `${heading} в питомнике Underwood под Минском. Цена и наличие саженцев, описание растения и рекомендации по уходу.`
      : `${heading} в питомнике Underwood под Минском. Сравните сорта, размеры и цены саженцев, проверьте наличие перед поездкой.`,
  }
}

export function catalogSEO(
  params: Record<string, string | string[] | undefined>,
  sections: Section[],
  total: number,
) {
  const section = sections.find(({ key }) => key === params.category)
  const page = typeof params.page === 'string' ? Number(params.page) : 1
  const validPage =
    Number.isInteger(page) &&
    page > 1 &&
    page <= Math.ceil((section?.count ?? total) / defaultPageSize) &&
    params.page === String(page)
  const noIndex = Object.keys(params).some((key) => {
    if (key === 'category') return !section
    if (key === 'page') return !validPage
    return !/^(utm_\w+|gclid|fbclid|yclid)$/i.test(key)
  })
  const currentPage = validPage && !noIndex ? page : 1
  return { section, noIndex, page: currentPage, path: sectionPath(section?.key, currentPage) }
}

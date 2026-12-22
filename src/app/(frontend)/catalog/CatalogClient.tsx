'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import * as motion from 'motion/react-client'
import { Filter, X } from 'lucide-react'

import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import { Slider } from '@/components/ui/slider'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { PlantCard } from '../_components/plantCard/PlantCard'
import type { DBProduct } from './dbProducts'
import { comparePotCodes } from './productVariantSorting'
import { matchesProductSearch } from './productSearch'

import { catalogSections, defaultPageSize, sectionCopy, sectionPath } from './catalogSections'

const perPageOptions = [defaultPageSize, 24, 48] as const

type CatalogSearchParams = Record<string, string | string[] | undefined>

type CatalogClientProps = {
  products: DBProduct[]
  heading: string
  description: string
}

type CatalogState = {
  query: string
  selectedCategories: string[]
  selectedPots: string[]
  priceRange: [number, number]
  inStockOnly: boolean
  perPage: number
  page: number
}

type LowestPricedSelection = {
  variantId: number
  potId: number
  price: number
}

function normalizePotCode(value: string) {
  return value.trim().toUpperCase()
}

function splitQueryValue(value: string) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function readListParam(value: string | string[] | undefined) {
  if (!value) {
    return []
  }

  const list = Array.isArray(value) ? value.flatMap(splitQueryValue) : splitQueryValue(value)
  return Array.from(new Set(list))
}

function readNumberParam(value: string | string[] | undefined, fallback: number) {
  const raw = Array.isArray(value) ? value[0] : value
  if (!raw) {
    return fallback
  }

  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : fallback
}

function readBooleanParam(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value
  return raw === '1' || raw === 'true'
}

function buildStateFromSearchParams(
  searchParams: CatalogSearchParams,
  minPrice: number,
  maxPrice: number,
  categoryKeys: string[],
  potVolumes: string[],
): CatalogState {
  const categorySet = new Set(categoryKeys)
  const potSet = new Set(potVolumes.map(normalizePotCode))

  const selectedCategories = readListParam(searchParams.category).filter((key) =>
    categorySet.has(key),
  )
  const selectedPots = readListParam(searchParams.pot)
    .map(normalizePotCode)
    .filter((pot) => potSet.has(pot))

  const rawMin = readNumberParam(searchParams.priceMin, minPrice)
  const rawMax = readNumberParam(searchParams.priceMax, maxPrice)
  const normalizedMin = Math.max(minPrice, Math.min(rawMin, maxPrice))
  const normalizedMax = Math.max(minPrice, Math.min(rawMax, maxPrice))
  const priceRange: [number, number] =
    normalizedMin <= normalizedMax ? [normalizedMin, normalizedMax] : [minPrice, maxPrice]

  const perPageValue = readNumberParam(searchParams.perPage, defaultPageSize)
  const perPage = perPageOptions.includes(perPageValue as (typeof perPageOptions)[number])
    ? perPageValue
    : defaultPageSize

  const pageValue = Math.max(1, Math.floor(readNumberParam(searchParams.page, 1)))

  return {
    query: (Array.isArray(searchParams.q) ? searchParams.q[0] : searchParams.q) ?? '',
    selectedCategories,
    selectedPots,
    priceRange,
    inStockOnly: readBooleanParam(searchParams.stock),
    perPage,
    page: pageValue,
  }
}

function buildSearchParamsFromState(state: CatalogState, minPrice: number, maxPrice: number) {
  const params = new URLSearchParams()

  if (state.query.trim()) {
    params.set('q', state.query.trim())
  }

  if (state.selectedCategories.length > 0) {
    params.set('category', state.selectedCategories.join(','))
  }

  if (state.selectedPots.length > 0) {
    params.set('pot', state.selectedPots.join(','))
  }

  if (state.priceRange[0] > minPrice) {
    params.set('priceMin', String(state.priceRange[0]))
  }

  if (state.priceRange[1] < maxPrice) {
    params.set('priceMax', String(state.priceRange[1]))
  }

  if (state.inStockOnly) {
    params.set('stock', '1')
  }

  if (state.perPage !== defaultPageSize) {
    params.set('perPage', String(state.perPage))
  }

  if (state.page !== 1) {
    params.set('page', String(state.page))
  }

  return params.toString()
}

function findLowestPricedSelection(
  product: DBProduct,
  options: {
    selectedPots: string[]
    priceRange: [number, number]
    inStockOnly: boolean
  },
): LowestPricedSelection | null {
  const selectedPotCodes = new Set(options.selectedPots.map(normalizePotCode))
  let lowestSelection: LowestPricedSelection | null = null

  product.variants.forEach((variant) => {
    variant.pots.forEach((pot) => {
      const potCode = normalizePotCode(pot.name)

      if (selectedPotCodes.size > 0 && !selectedPotCodes.has(potCode)) {
        return
      }

      if (pot.price < options.priceRange[0] || pot.price > options.priceRange[1]) {
        return
      }

      if (options.inStockOnly && !pot.inStock) {
        return
      }

      if (!lowestSelection || pot.price < lowestSelection.price) {
        lowestSelection = {
          variantId: variant.id,
          potId: pot.id,
          price: pot.price,
        }
      }
    })
  })

  return lowestSelection
}

export function CatalogClient({ products, heading, description }: CatalogClientProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // Calculate dynamic filter values from products
  const { categories, potVolumes, minPrice, maxPrice } = useMemo(() => {
    const pots = new Set<string>()
    let min = Infinity
    let max = -Infinity

    products.forEach((product) => {
      product.variants.forEach((variant) => {
        variant.pots.forEach((pot) => {
          pots.add(normalizePotCode(pot.name))
          if (pot.price < min) min = pot.price
          if (pot.price > max) max = pot.price
        })
      })
    })

    return {
      categories: catalogSections(products),
      potVolumes: Array.from(pots).sort(comparePotCodes),
      minPrice: Number.isFinite(min) ? Math.floor(min) : 0,
      maxPrice: Number.isFinite(max) ? Math.ceil(max) : 0,
    }
  }, [products])

  const initialState = useMemo(() => {
    const params: CatalogSearchParams = {}
    searchParams.forEach((_value, key) => {
      params[key] = searchParams.getAll(key)
    })

    return buildStateFromSearchParams(
      params,
      minPrice,
      maxPrice,
      categories.map((category) => category.key),
      potVolumes,
    )
  }, [searchParams, categories, maxPrice, minPrice, potVolumes])

  const [showFilters, setShowFilters] = useState(false)
  const [query, setQuery] = useState(initialState.query)
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialState.selectedCategories,
  )
  const [selectedPots, setSelectedPots] = useState<string[]>(initialState.selectedPots)
  const [priceRange, setPriceRange] = useState<[number, number]>(initialState.priceRange)
  const [appliedPriceRange, setAppliedPriceRange] = useState<[number, number]>(
    initialState.priceRange,
  )
  const [inStockOnly, setInStockOnly] = useState(initialState.inStockOnly)
  const [perPage, setPerPage] = useState<number>(initialState.perPage)
  const [requestedPage, setPage] = useState<number>(initialState.page)

  const initialQuery = useMemo(
    () =>
      buildSearchParamsFromState(
        {
          query: initialState.query,
          selectedCategories: initialState.selectedCategories,
          selectedPots: initialState.selectedPots,
          priceRange: initialState.priceRange,
          inStockOnly: initialState.inStockOnly,
          perPage: initialState.perPage,
          page: initialState.page,
        },
        minPrice,
        maxPrice,
      ),
    [initialState, maxPrice, minPrice],
  )
  const lastSyncedQueryRef = useRef(initialQuery)

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setAppliedPriceRange(priceRange)
    }, 300)

    return () => window.clearTimeout(timeoutId)
  }, [priceRange])

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      if (!matchesProductSearch(product.name, query)) {
        return false
      }

      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(product.categoryKey) &&
        !selectedCategories.includes(product.plantCategory.slug)
      ) {
        return false
      }

      return product.variants.some((variant) => {
        return variant.pots.some((pot) => {
          const potCode = normalizePotCode(pot.name)

          if (selectedPots.length > 0 && !selectedPots.includes(potCode)) {
            return false
          }

          if (pot.price < appliedPriceRange[0] || pot.price > appliedPriceRange[1]) {
            return false
          }

          if (inStockOnly && !pot.inStock) {
            return false
          }

          return true
        })
      })
    })
  }, [products, query, selectedCategories, selectedPots, appliedPriceRange, inStockOnly])

  const sortedProducts = useMemo(() => {
    return [...filteredProducts].sort((left, right) => {
      const leftSelection = findLowestPricedSelection(left, {
        selectedPots,
        priceRange: appliedPriceRange,
        inStockOnly,
      })
      const rightSelection = findLowestPricedSelection(right, {
        selectedPots,
        priceRange: appliedPriceRange,
        inStockOnly,
      })

      const leftPrice = leftSelection?.price ?? Number.POSITIVE_INFINITY
      const rightPrice = rightSelection?.price ?? Number.POSITIVE_INFINITY

      return leftPrice - rightPrice || left.name.localeCompare(right.name, 'ru')
    })
  }, [appliedPriceRange, filteredProducts, inStockOnly, selectedPots])

  const getInitialSelection = (product: DBProduct) => {
    const lowestSelection = findLowestPricedSelection(product, {
      selectedPots,
      priceRange: appliedPriceRange,
      inStockOnly,
    })

    const initialVariant =
      product.variants.find((variant) => variant.id === lowestSelection?.variantId) ??
      product.variants[0]
    const initialPot =
      initialVariant?.pots.find((pot) => pot.id === lowestSelection?.potId) ??
      initialVariant?.pots[0]

    return {
      initialVariantId: initialVariant?.id,
      initialPotId: initialPot?.id,
    }
  }

  const getDisplayProduct = (product: DBProduct): DBProduct => {
    if (selectedPots.length === 0) {
      return product
    }

    const matchingVariants = product.variants.filter((variant) =>
      variant.pots.some((pot) => selectedPots.includes(normalizePotCode(pot.name))),
    )

    if (matchingVariants.length === 0) {
      return product
    }

    return {
      ...product,
      variants: matchingVariants,
    }
  }

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / perPage))

  const page = Math.min(requestedPage, totalPages)

  useEffect(() => {
    const nextQuery = buildSearchParamsFromState(
      {
        query,
        selectedCategories,
        selectedPots,
        priceRange: appliedPriceRange,
        inStockOnly,
        perPage,
        page,
      },
      minPrice,
      maxPrice,
    )

    if (nextQuery === lastSyncedQueryRef.current) {
      return
    }

    lastSyncedQueryRef.current = nextQuery
    const href = nextQuery ? `${pathname}?${nextQuery}` : pathname
    // The catalog already has its data. Keep the URL shareable without remounting
    // the catalog through a server navigation on every filter change.
    window.history.replaceState(null, '', `${href}${window.location.hash}`)
  }, [
    inStockOnly,
    maxPrice,
    minPrice,
    page,
    pathname,
    perPage,
    appliedPriceRange,
    query,
    selectedCategories,
    selectedPots,
  ])

  const paginatedProducts = useMemo(() => {
    const start = (page - 1) * perPage
    return sortedProducts.slice(start, start + perPage)
  }, [page, perPage, sortedProducts])

  const pageItems: (number | 'ellipsis')[] = useMemo(() => {
    const items: (number | 'ellipsis')[] = []

    if (totalPages <= 7) {
      for (let index = 1; index <= totalPages; index += 1) {
        items.push(index)
      }
      return items
    }

    items.push(1)

    if (page > 3) items.push('ellipsis')

    const start = Math.max(2, page - 1)
    const end = Math.min(totalPages - 1, page + 1)

    for (let index = start; index <= end; index += 1) {
      items.push(index)
    }

    if (page < totalPages - 2) items.push('ellipsis')

    items.push(totalPages)
    return items
  }, [page, totalPages])

  const toggleCategory = (key: string) => {
    setSelectedCategories((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key],
    )
    setPage(1)
  }

  const togglePot = (pot: string) => {
    setSelectedPots((prev) => (prev.includes(pot) ? prev.filter((p) => p !== pot) : [...prev, pot]))
    setPage(1)
  }

  const clearFilters = () => {
    setSelectedCategories([])
    setSelectedPots([])
    setPriceRange([minPrice, maxPrice])
    setAppliedPriceRange([minPrice, maxPrice])
    setInStockOnly(false)
    setPage(1)
  }

  const clearSearch = () => {
    setQuery('')
    setPage(1)
  }

  const goToPage = (nextPage: number) => {
    const clampedPage = Math.min(Math.max(1, nextPage), totalPages)
    setPage(clampedPage)

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const current =
    selectedCategories.length === 1
      ? categories.find((cat) => cat.key === selectedCategories[0])
      : undefined
  const copy = current && sectionCopy(current)
  const links = categories.filter((cat) => cat.parent === (current?.parent ?? current?.key))
  const hasActiveFilters =
    selectedCategories.length > 0 ||
    selectedPots.length > 0 ||
    priceRange[0] > minPrice ||
    priceRange[1] < maxPrice ||
    inStockOnly

  const linkPages =
    !query.trim() &&
    (!hasActiveFilters ||
      (current &&
        !selectedPots.length &&
        !inStockOnly &&
        appliedPriceRange[0] === minPrice &&
        appliedPriceRange[1] === maxPrice)) &&
    perPage === defaultPageSize

  return (
    <>
      <section className="bg-cream-dark py-12">
        <div className="container">
          <nav className="mb-4 text-sm text-muted-foreground">
            <Link href="/" className="transition-colors hover:text-foreground">
              Главная
            </Link>
            <span className="mx-2">/</span>
            <span className="text-foreground">Каталог</span>
          </nav>
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">
            {copy?.heading ?? heading}
          </h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">{copy?.description ?? description}</p>
          <nav
            aria-label="Разделы каталога"
            className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-forest"
          >
            {current && <Link href="/catalog">Все растения</Link>}
            {current?.parent && (
              <Link href={sectionPath(current.parent)}>
                {categories.find((cat) => cat.key === current.parent)?.label}
              </Link>
            )}
            {links.map((cat) => (
              <Link
                key={cat.key}
                href={sectionPath(cat.key)}
                prefetch={false}
                aria-current={current?.key === cat.key ? 'page' : undefined}
                className="hover:underline aria-current:font-semibold"
              >
                {cat.label}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section className="py-8 lg:py-12">
        <div className="container">
          <div className="lg:grid lg:grid-cols-[280px_1fr] lg:gap-x-8 lg:gap-y-6">
            <div className="mb-6 flex flex-col gap-4 lg:col-start-2 lg:row-start-1 lg:mb-0 lg:flex-row lg:items-center lg:justify-between">
              {query.trim() && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm">
                    Поиск: {query.trim()}
                    <button
                      type="button"
                      aria-label="Снять поисковый запрос"
                      onClick={clearSearch}
                      className="inline-flex size-6 items-center justify-center"
                    >
                      <X size={16} />
                    </button>
                  </span>
                </div>
              )}

              <div className="ml-auto flex w-full items-center justify-between gap-3 lg:w-auto">
                <Button
                  variant="outline"
                  onClick={() => setShowFilters((prev) => !prev)}
                  aria-expanded={showFilters}
                  aria-controls="catalog-filters"
                  className="h-10 min-w-0 flex-1 px-2 min-[360px]:px-4 lg:hidden"
                >
                  <Filter data-icon="inline-start" aria-hidden="true" />
                  Фильтры{hasActiveFilters ? ' •' : ''}
                </Button>

                <div className="flex shrink-0 items-center gap-2">
                  <label
                    htmlFor="per-page"
                    className="text-xs text-muted-foreground min-[360px]:text-sm"
                  >
                    На странице
                  </label>
                  <Select
                    value={String(perPage)}
                    onValueChange={(value: string) => {
                      setPerPage(Number(value))
                      setPage(1)
                    }}
                  >
                    <SelectTrigger id="per-page" className="h-10 w-[72px] px-2">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {perPageOptions.map((option) => (
                          <SelectItem key={option} value={String(option)}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <aside
              id="catalog-filters"
              className={cn(
                'mb-8 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mb-0 lg:block',
                showFilters ? 'block' : 'hidden',
              )}
            >
              <div className="bg-card shadow-soft sticky top-24 rounded-xl p-6">
                <div className="mb-6 flex items-center justify-between">
                  <h3 className="font-semibold text-foreground">Фильтры</h3>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                      Сбросить
                    </button>
                  )}
                </div>

                <div className="mb-6">
                  <p className="mb-3 text-sm font-medium text-foreground">Категория</p>
                  <div className="space-y-2">
                    {categories
                      .filter((cat) => !cat.parent || selectedCategories.includes(cat.key))
                      .map((cat) => (
                        <label key={cat.key} className="flex cursor-pointer items-center gap-3">
                          <input
                            type="checkbox"
                            checked={selectedCategories.includes(cat.key)}
                            onChange={() => toggleCategory(cat.key)}
                            className="accent-forest h-4 w-4 rounded border-border"
                          />
                          <span className="text-sm text-muted-foreground">{cat.label}</span>
                        </label>
                      ))}
                  </div>
                </div>

                <div className="mb-6">
                  <p className="mb-3 text-sm font-medium text-foreground">Объём горшка</p>
                  <div className="flex flex-wrap gap-2">
                    {potVolumes.map((pot) => (
                      <button
                        key={pot}
                        type="button"
                        onClick={() => togglePot(pot)}
                        className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                          selectedPots.includes(pot)
                            ? 'bg-forest text-primary-foreground'
                            : 'bg-muted text-muted-foreground hover:bg-accent'
                        }`}
                      >
                        {pot}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-6">
                  <p className="mb-3 text-sm font-medium text-foreground">
                    Цена: {priceRange[0]} - {priceRange[1]} BYN
                  </p>
                  <Slider
                    value={priceRange}
                    onValueChange={(value) => {
                      setPriceRange([value[0] ?? minPrice, value[1] ?? maxPrice])
                      setPage(1)
                    }}
                    min={minPrice}
                    max={maxPrice}
                    step={1}
                    minStepsBetweenThumbs={1}
                    className="mt-2"
                  />
                </div>

                <div>
                  <label className="flex cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(event) => {
                        setInStockOnly(event.target.checked)
                        setPage(1)
                      }}
                      className="accent-forest h-4 w-4 rounded border-border"
                    />
                    <span className="text-sm text-muted-foreground">Только в наличии</span>
                  </label>
                </div>
              </div>
            </aside>

            <div className="lg:col-start-2 lg:row-start-2">
              <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                {filteredProducts.length > 0
                  ? `Показано ${(page - 1) * perPage + 1}–${Math.min(page * perPage, filteredProducts.length)} из ${filteredProducts.length}`
                  : 'Найдено 0 растений'}
              </p>
              {filteredProducts.length > 0 ? (
                <>
                  <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                    {paginatedProducts.map((product, index) => {
                      const displayProduct = getDisplayProduct(product)

                      return (
                        <PlantCard
                          key={`${product.slug}-${selectedPots.join(',')}-${appliedPriceRange.join('-')}-${inStockOnly}`}
                          {...displayProduct}
                          {...getInitialSelection(displayProduct)}
                          imageLoading={index < 3 ? 'eager' : 'lazy'}
                        />
                      )
                    })}
                  </div>

                  {totalPages > 1 && (
                    <Pagination className="mt-10">
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious
                            disabled={page === 1}
                            onClick={() => goToPage(page - 1)}
                            className={page === 1 ? 'pointer-events-none opacity-50' : ''}
                          />
                        </PaginationItem>

                        {pageItems.map((item, index) =>
                          item === 'ellipsis' ? (
                            <PaginationItem key={`ellipsis-${index}`}>
                              <PaginationEllipsis />
                            </PaginationItem>
                          ) : (
                            <PaginationItem key={item}>
                              {linkPages && item !== page ? (
                                <Link
                                  prefetch={false}
                                  href={sectionPath(current?.key, item)}
                                  className={buttonVariants({ variant: 'ghost', size: 'icon' })}
                                >
                                  {item}
                                </Link>
                              ) : (
                                <PaginationLink
                                  isActive={item === page}
                                  onClick={() => goToPage(item)}
                                >
                                  {item}
                                </PaginationLink>
                              )}
                            </PaginationItem>
                          ),
                        )}

                        <PaginationItem>
                          <PaginationNext
                            disabled={page === totalPages}
                            onClick={() => goToPage(page + 1)}
                            className={page === totalPages ? 'pointer-events-none opacity-50' : ''}
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  )}
                </>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="py-16 text-center"
                >
                  <p className="mb-4 text-muted-foreground">
                    {query.trim()
                      ? `По запросу «${query.trim()}» растения не найдены. Попробуйте другое название или измените фильтры.`
                      : 'Растения не найдены по заданным фильтрам'}
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    {query.trim() && (
                      <Button variant="outline" onClick={clearSearch}>
                        Очистить поиск
                      </Button>
                    )}
                    {hasActiveFilters && (
                      <Button variant="outline" onClick={clearFilters}>
                        Сбросить фильтры
                      </Button>
                    )}
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

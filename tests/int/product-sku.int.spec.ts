import { describe, expect, it } from 'vitest'
import { generateSkuHook } from '@/collections/ProductVariants/hooks/generate-sku.hook'

describe('product SKU generation', () => {
  it.each([
    ['holger', 'C5', 'conifers-juniper-holger-C5'],
    ['Rubyfall-everbearing', 'C1', 'berries-raspberry-rubyfall-everbearing-C1'],
    ['berries-raspberry-rubifol', 'C1', 'berries-raspberry-rubifol-C1'],
  ])('keeps the correct SKU for %s on a price update', async (slug, code, sku) => {
    const result = await generateSkuHook({
      operation: 'update',
      data: { price: 20 },
      originalDoc: { item: 1, pot: 2, variantType: 'none' },
      req: {
        payload: {
          findByID: async ({ collection }: { collection: string }) =>
            collection === 'product-items' ? { slug } : { code },
        },
      },
    } as unknown as Parameters<typeof generateSkuHook>[0])

    expect(result).toEqual({ price: 20, sku })
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getArticles } from '@/collections/Articles/fetchers'

const find = vi.hoisted(() => vi.fn())
vi.mock('@/lib/payload/client', () => ({ getPayloadClient: async () => ({ find }) }))

describe('articles selected on a product', () => {
  beforeEach(() => find.mockReset())

  it('does not load the blog for an empty selection', async () => {
    expect(await getArticles([])).toEqual([])
    expect(find).not.toHaveBeenCalled()
  })

  it('requests published selections only and preserves editor order when an article disappears', async () => {
    find.mockResolvedValue({ docs: [{ id: 3 }, { id: 6 }] })
    expect(await getArticles([6, 4, 3])).toEqual([{ id: 6 }, { id: 3 }])
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'articles',
        where: { status: { equals: 'Published' }, id: { in: [6, 4, 3] } },
      }),
    )
  })
})

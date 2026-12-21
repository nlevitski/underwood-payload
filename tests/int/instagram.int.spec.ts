import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { videoCopy } from '@/lib/instagram/copy'
import { downloadCover } from '@/lib/instagram/cover'
import { posts } from '@/lib/instagram/meta'
import { run } from '@/lib/instagram/sync'
import { readState, saveState, type Connection } from '@/lib/instagram/state'

let saved: Connection | null = null
vi.mock('@/lib/instagram/state', async (original) => ({
  ...(await original<typeof import('@/lib/instagram/state')>()),
  readState: async () => structuredClone(saved),
  saveState: async (state: Connection | null) => {
    saved = structuredClone(state)
  },
}))

const profile = { id: '100', username: 'underwood_by' }
const reel = {
  id: '1234567890123456789',
  media_type: 'VIDEO',
  media_product_type: 'REELS',
  timestamp: '2026-03-01T10:00:00+0000',
  caption: '🌱 Голубика Дюк! Как посадить? #сад',
  permalink: 'https://www.instagram.com/p/Dd3LuNEI2U_/',
}
const token = 'sample-instagram-token'
function mockPayload() {
  return {
    find: vi.fn().mockResolvedValue({ docs: [] }),
    create: vi.fn().mockResolvedValue({ id: 1 }),
  } as unknown as Payload
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  saved = null
})

describe('Instagram import', () => {
  it('creates a short title locally and uses Minsk time for the fallback', () => {
    expect(
      videoCopy('🌿 #сад @underwood_by https://example.com\nГолубика Дюк! Сажаем вместе', 0).title,
    ).toBe('Голубика Дюк!')
    expect(videoCopy('🌿 #сад', Date.parse('2026-12-31T23:00:00Z')).title).toBe(
      'В питомнике Underwood · 01.01.2027',
    )
    expect(videoCopy('Туя '.repeat(400), 0).title.length).toBeLessThanOrEqual(80)
  })

  it('never sends credentials to a pagination URL or fetches arbitrary cover hosts', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          data: [reel, { ...reel, media_type: 'IMAGE' }, { ...reel, media_product_type: 'STORY' }],
          paging: { next: 'https://example.com/', cursors: { after: 'next' } },
        }),
      )
      .mockResolvedValueOnce(Response.json({ data: [] }))
    vi.stubGlobal('fetch', fetcher)
    const page = await posts(token)
    expect(page.videos).toHaveLength(1)
    await posts(token, page.next)
    expect(fetcher.mock.calls[1][0].host).toBe('graph.instagram.com')
    expect(fetcher.mock.calls[1][0].searchParams.get('after')).toBe('next')
    await downloadCover('https://cdninstagram.com.example.com/a.jpg')
    await downloadCover('http://127.0.0.1/a.jpg')
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('refuses another profile without replacing saved credentials', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ ...profile, username: 'other' })),
    )
    await expect(run(mockPayload(), 'connect', token)).rejects.toThrow('underwood_by')
    expect(await readState()).toBeNull()
  })

  it('keeps archive private and never overwrites existing posts on repeat checks', async () => {
    const payload = mockPayload()
    const fresh = {
      ...reel,
      id: '987654321',
      timestamp: '2026-03-02T10:00:00Z',
      permalink: 'https://www.instagram.com/reel/TEST123/',
    }
    const fetcher = vi.fn(async (url: URL) =>
      Response.json(url.pathname.endsWith('/me') ? profile : { data: [fresh, reel] }),
    )
    vi.stubGlobal('fetch', fetcher)
    vi.useFakeTimers().setSystemTime(new Date('2026-03-02T09:00:00Z'))
    await run(payload, 'connect', token)
    expect(JSON.stringify(await readState())).not.toContain(token)
    await run(payload, 'tick')
    expect(fetcher).toHaveBeenCalledTimes(2)
    await run(payload, 'archive')
    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ published: false, instagramId: reel.id }),
      }),
    )
    await run(payload, 'enable')
    vi.setSystemTime(new Date('2026-03-02T10:01:00Z'))
    expect(await run(payload, 'tick')).toBe(1)
    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ published: true, instagramId: fresh.id }),
      }),
    )
    expect(await run(payload, 'tick')).toBe(0)
    const state = await readState()
    await saveState({ ...state!, seen: {} })
    vi.mocked(payload.find).mockResolvedValueOnce({ docs: [{ id: 7 }] } as Awaited<
      ReturnType<Payload['find']>
    >)
    expect(await run(payload, 'sync')).toBe(0)
    expect(payload.create).toHaveBeenCalledTimes(2)
    await run(payload, 'disconnect')
    expect(await readState()).toBeNull()
  })

  it('does not advance the last successful check or leak API errors on failure', async () => {
    const payload = mockPayload()
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json(profile))
        .mockResolvedValueOnce(Response.json({ data: [] }))
        .mockRejectedValueOnce(new Error(token)),
    )
    await run(payload, 'connect', token)
    await expect(run(payload, 'sync')).rejects.toThrow('Не удалось')
    expect((await readState())?.checkedAt).toBeUndefined()
    expect(JSON.stringify(await readState())).not.toContain(token)
  })
})

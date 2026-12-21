import { z } from 'zod'
import { videoSource } from '@/lib/video-source'

export const username = 'underwood_by'
export class SyncError extends Error {}

async function graph(path: string, token: string, params: Record<string, string>) {
  const url = new URL(path, 'https://graph.instagram.com')
  url.search = new URLSearchParams(params).toString()
  const response = await fetch(url, {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) {
    throw new SyncError(
      response.status === 429 || response.status >= 500
        ? 'Instagram временно недоступен. Повторите проверку позже.'
        : 'Instagram отклонил запрос. Проверьте срок действия токена и разрешение instagram_business_basic.',
    )
  }
  return response.json() as Promise<unknown>
}

export async function account(token: string) {
  const profile = z
    .object({ id: z.string().min(1), username: z.string() })
    .parse(await graph('/v25.0/me', token, { fields: 'id,username' }))
  if (profile.username.toLowerCase() !== username)
    throw new SyncError('Нужен токен аккаунта @' + username)
  return profile.id
}

export async function refresh(token: string) {
  const data = await graph('/refresh_access_token', '', {
    grant_type: 'ig_refresh_token',
    access_token: token,
  })
  return z.object({ access_token: z.string().min(1) }).parse(data).access_token
}

const pageSchema = z.object({
  data: z.array(
    z.object({
      id: z.string().regex(/^\d+$/),
      media_type: z.string(),
      media_product_type: z.string().optional(),
      timestamp: z.string(),
      permalink: z.string().nullish(),
      caption: z.string().nullish(),
      thumbnail_url: z.string().nullish(),
    }),
  ),
  paging: z
    .object({
      next: z.string().optional(),
      cursors: z.object({ after: z.string().optional() }).optional(),
    })
    .optional(),
})

export async function posts(token: string, after?: string, limit = 25) {
  const page = pageSchema.parse(
    await graph('/v25.0/me/media', token, {
      fields: 'id,media_type,media_product_type,permalink,caption,timestamp,thumbnail_url',
      limit: String(limit),
      ...(after ? { after } : {}),
    }),
  )
  const next = page.paging?.next ? page.paging.cursors?.after : undefined
  if (page.paging?.next && (!next || next === after))
    throw new SyncError('Не удалось получить следующую страницу Instagram.')
  const videos = []
  let oldest = Infinity
  for (const item of page.data) {
    const time = Date.parse(item.timestamp)
    if (!Number.isFinite(time))
      throw new SyncError('Instagram вернул некорректную дату публикации.')
    oldest = Math.min(oldest, time)
    if (item.media_type !== 'VIDEO' || item.media_product_type === 'STORY') continue
    const source = videoSource(item.permalink)
    if (source?.platform !== 'instagram') continue
    videos.push({
      id: item.id,
      time,
      url: source.url,
      caption: item.caption ?? '',
      thumbnail: item.thumbnail_url,
    })
  }
  return { videos, oldest, next }
}

export type Reel = Awaited<ReturnType<typeof posts>>['videos'][number]

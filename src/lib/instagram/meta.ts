import { z } from 'zod'
import { videoSource } from '@/lib/video-source'

export const username = 'underwood_by'
// Instagram account ID from the nursery's Unified Login dashboard, not a Facebook user ID.
const instagramId = '17841473496824696'
export type Login = 'unified' | 'instagram'
export class SyncError extends Error {}
export class AccessError extends SyncError {}

async function graph(
  path: string,
  token: string,
  params: Record<string, string>,
  login: Login = 'instagram',
) {
  const url = new URL(
    path,
    login === 'unified' ? 'https://graph.facebook.com' : 'https://graph.instagram.com',
  )
  url.search = new URLSearchParams(params).toString()
  const response = await fetch(url, {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) {
    // Never log or relay Meta's raw response, which may contain secrets.
    const body = await response.json().catch(() => null)
    const code = body?.error?.code
    if (
      response.status === 429 ||
      response.status >= 500 ||
      body?.error?.is_transient ||
      [4, 17, 32, 613].includes(code)
    )
      throw new SyncError('Instagram временно недоступен. Повторите проверку позже.')
    if (code === 190 || response.status === 401)
      throw new AccessError(
        'Meta отклонила маркер. Проверьте способ входа или создайте новый маркер.',
      )
    const permission = login === 'unified' ? 'instagram_basic' : 'instagram_business_basic'
    throw new SyncError('Проверьте доступ к @' + username + ' и разрешение ' + permission + '.')
  }
  return response.json() as Promise<unknown>
}

function profilePath(login: Login) {
  return login === 'unified' ? '/v27.0/' + instagramId : '/v25.0/me'
}

export async function account(token: string, login: Login = 'instagram') {
  const profile = z
    .object({ id: z.string().min(1), username: z.string() })
    .parse(await graph(profilePath(login), token, { fields: 'id,username' }, login))
  if (
    profile.username.toLowerCase() !== username ||
    (login === 'unified' && profile.id !== instagramId)
  )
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

export async function posts(token: string, after?: string, limit = 25, login: Login = 'instagram') {
  const page = pageSchema.parse(
    await graph(
      profilePath(login) + '/media',
      token,
      {
        fields: 'id,media_type,media_product_type,permalink,caption,timestamp,thumbnail_url',
        limit: String(limit),
        ...(after ? { after } : {}),
      },
      login,
    ),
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

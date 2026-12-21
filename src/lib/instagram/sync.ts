import type { Payload } from 'payload'
import { videoCopy } from './copy'
import { downloadCover } from './cover'
import { account, posts, refresh, AccessError, SyncError, type Login, type Reel } from './meta'
import { decrypt, encrypt, readState, saveState, type Connection } from './state'

const day = 86400000
const globalSync = globalThis as typeof globalThis & { instagramBusy?: boolean }

// This trusted importer runs only after the endpoint verifies an admin or scheduler.
// Local API must see unpublished records and write protected source metadata.
async function insert(payload: Payload, reel: Reel, published: boolean) {
  const aliases = ['p', 'tv', 'reel'].map((type) =>
    reel.url.replace(/\/(p|tv|reel)\//, '/' + type + '/'),
  )
  const existing = await payload.find({
    collection: 'videos',
    depth: 0,
    limit: 1,
    select: { instagram: true },
    overrideAccess: true,
    where: { or: [{ instagramId: { equals: reel.id } }, { instagram: { in: aliases } }] },
  })
  if (existing.docs.length) return false
  const copy = videoCopy(reel.caption, reel.time)
  let cover: number | undefined
  if (reel.thumbnail) {
    const data = await downloadCover(reel.thumbnail).catch(() => undefined)
    if (data) {
      const media = await payload.create({
        collection: 'media',
        overrideAccess: true,
        depth: 0,
        data: { alt: copy.title, cropToSquare: false },
        file: {
          data,
          mimetype: 'image/webp',
          name: 'instagram-' + reel.id + '.webp',
          size: data.length,
        },
      })
      cover = media.id
    }
  }
  try {
    await payload.create({
      collection: 'videos',
      depth: 0,
      overrideAccess: true,
      data: {
        ...copy,
        instagram: reel.url,
        instagramId: reel.id,
        instagramCaption: reel.caption,
        instagramSyncedAt: new Date().toISOString(),
        published,
        publishedAt: new Date(reel.time).toISOString(),
        primarySource: 'instagram',
        cover,
      },
    })
  } catch (error) {
    if (cover)
      await payload.delete({ collection: 'media', id: cover, overrideAccess: true }).catch(() => {})
    throw error
  }
  return true
}

async function scan(payload: Payload, state: Connection, token: string, archive: boolean) {
  const started = Date.now()
  // Overlap successive reads to catch delayed posts. Remember deletions during the overlap.
  const since = Math.max(state.connectedAt, (state.checkedAt ?? 0) - 2 * day)
  let cursor = archive ? state.archiveAfter : undefined
  let count = 0
  for (;;) {
    const { videos, next, oldest } = await posts(
      token,
      cursor,
      archive ? 5 - count : 25,
      state.login,
    )
    for (const reel of videos) {
      if (archive ? reel.time >= state.connectedAt : reel.time < since) continue
      if (state.seen[reel.id]) continue
      if (await insert(payload, reel, !archive)) count++
      if (!archive) state.seen[reel.id] = reel.time
    }
    if (archive) {
      state.archiveAfter = next
      state.archiveDone = !next
      if (count >= 5 || Date.now() - started > 20000) break
    }
    if (!next || (!archive && oldest < since)) break
    cursor = next
  }
  if (!archive) {
    state.checkedAt = started
    state.count = count
    state.seen = Object.fromEntries(
      Object.entries(state.seen).filter(([, time]) => time >= started - 2 * day),
    )
  }
  return count
}

export type Action = 'connect' | 'disconnect' | 'enable' | 'pause' | 'archive' | 'sync' | 'tick'

export async function run(
  payload: Payload,
  action: Action,
  input?: string,
  login: Login = 'instagram',
) {
  if (globalSync.instagramBusy) throw new SyncError('Синхронизация уже выполняется.')
  globalSync.instagramBusy = true
  try {
    if (action === 'disconnect') return await saveState(null)
    const state = await readState()
    if (action === 'connect') {
      if (!input) throw new SyncError('Введите токен доступа Instagram.')
      const connectedAt = Date.now()
      const id = await account(input, login)
      await posts(input, undefined, 1, login)
      return await saveState({
        ...(state?.id === id ? state : { id, connectedAt, seen: {} }),
        login,
        archiveAfter:
          state?.id === id && (state.login ?? 'instagram') === login
            ? state.archiveAfter
            : undefined,
        token: encrypt(input),
        refreshAt: login === 'instagram' ? Date.now() + 2 * day : undefined,
        enabled: false,
        error: undefined,
      })
    }
    if (!state) {
      if (action === 'tick') return
      throw new SyncError('Сначала подключите Instagram.')
    }
    if (action === 'enable' || action === 'pause') {
      state.enabled = action === 'enable'
      return await saveState(state)
    }
    const due =
      state.login !== 'unified' && state.refreshAt !== undefined && Date.now() >= state.refreshAt
    if (action === 'tick' && !state.enabled && !due) return
    if (action === 'archive' && state.archiveDone) return 0
    try {
      let token = decrypt(state.token)
      if (due) {
        token = await refresh(token)
        state.token = encrypt(token)
        state.refreshAt = Date.now() + 30 * day
        await saveState(state)
      }
      if (action === 'tick' && !state.enabled) return
      if ((await account(token, state.login)) !== state.id)
        throw new SyncError('Аккаунт Instagram изменился. Подключите его заново.')
      const count = await scan(payload, state, token, action === 'archive')
      state.error = undefined
      return count
    } catch (error) {
      if (error instanceof AccessError) {
        state.enabled = false
        state.refreshAt = undefined
      }
      state.error =
        error instanceof SyncError
          ? error.message
          : 'Не удалось завершить импорт. Повторите проверку позже.'
      throw new SyncError(state.error)
    } finally {
      await saveState(state)
    }
  } finally {
    globalSync.instagramBusy = false
  }
}

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { env } from '@/lib/env'
import { SyncError, type Login } from './meta'

// Keep credentials outside Payload, database exports and public media.
export type Connection = {
  id: string
  token: string
  login?: Login // Existing Instagram Login connections have no login field.
  refreshAt?: number
  enabled: boolean
  connectedAt: number
  checkedAt?: number
  count?: number
  error?: string
  archiveAfter?: string
  archiveDone?: boolean
  seen: Record<string, number>
}

function file() {
  if (!env.DATABASE_URL.startsWith('file:'))
    throw new SyncError('Для подключения нужна локальная база SQLite.')
  return path.join(path.dirname(path.resolve(env.DATABASE_URL.slice(5))), '.instagram-sync.json')
}

function key() {
  return createHash('sha256').update('underwood.instagram.v1:').update(env.PAYLOAD_SECRET).digest()
}

export async function readState(): Promise<Connection | null> {
  const raw = await readFile(file(), 'utf8').catch((err: NodeJS.ErrnoException) => {
    if (err.code === 'ENOENT') return null
    throw err
  })
  return raw ? JSON.parse(raw) : null
}

export function decrypt(value: string) {
  try {
    const data = Buffer.from(value, 'base64')
    const cipher = createDecipheriv('aes-256-gcm', key(), data.subarray(0, 12))
    cipher.setAuthTag(data.subarray(12, 28))
    return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString('utf8')
  } catch {
    throw new SyncError('Токен недоступен. Подключите аккаунт повторно.')
  }
}

export function encrypt(token: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}

export async function saveState(state: Connection | null) {
  const target = file()
  const tmp = target + '.' + randomBytes(8).toString('hex')
  await writeFile(tmp, JSON.stringify(state), { mode: 0o600, flag: 'wx' })
  await rename(tmp, target)
}

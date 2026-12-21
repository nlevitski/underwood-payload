import type { Endpoint } from 'payload'
import { z } from 'zod'
import { SyncError, username } from './meta'
import { readState } from './state'
import { run } from './sync'

const path = '/instagram/sync'
const command = z.union([
  z.object({
    action: z.literal('connect'),
    token: z.string().trim().min(20).regex(/^\S+$/),
    login: z.enum(['unified', 'instagram']).default('unified'),
  }),
  z.object({ action: z.enum(['enable', 'pause', 'disconnect', 'archive', 'sync']) }),
])
function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}
const forbidden = () => reply({ error: 'Требуется вход в админку.' }, 403)

export const instagramEndpoints: Endpoint[] = [
  {
    path,
    method: 'get',
    handler: async (req) => {
      if (req.user?.collection !== 'users') return forbidden()
      const state = await readState()
      return reply({
        username,
        connected: !!state,
        login: state ? (state.login ?? 'instagram') : 'unified',
        enabled: !!state?.enabled,
        checkedAt: state?.checkedAt,
        count: state?.count,
        error: state?.error,
        archiveDone: state?.archiveDone,
        scheduled: !!process.env.INSTAGRAM_TICK_KEY,
      })
    },
  },
  {
    path,
    method: 'post',
    handler: async (req) => {
      try {
        const key = process.env.INSTAGRAM_TICK_KEY
        if (key && req.headers.get('x-instagram-tick') === key) {
          await run(req.payload, 'tick')
          return reply({ ok: true })
        }
        if (
          req.user?.collection !== 'users' ||
          req.headers.get('x-underwood-admin') !== '1' ||
          req.headers.get('origin') !== req.payload.config.serverURL
        )
          return forbidden()
        const parsed = command.safeParse(await req.json?.().catch(() => null))
        if (!parsed.success) return reply({ error: 'Проверьте команду и токен доступа.' }, 400)
        const data = parsed.data
        const count = await run(
          req.payload,
          data.action,
          data.action === 'connect' ? data.token : undefined,
          data.action === 'connect' ? data.login : undefined,
        )
        return reply({ ok: true, count })
      } catch (error) {
        return reply(
          {
            error:
              error instanceof SyncError
                ? error.message
                : 'Не удалось связаться с Instagram или сохранить настройки.',
          },
          502,
        )
      }
    },
  },
]

'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Action } from '@/lib/instagram/sync'
import './InstagramSync.scss'

type Status = {
  connected: boolean
  username: string
  enabled: boolean
  scheduled: boolean
  archiveDone?: boolean
  checkedAt?: number
  count?: number
  error?: string
}

const path = '/api/videos/instagram/sync'
async function status() {
  const response = await fetch(path, { cache: 'no-store' })
  if (!response.ok) throw new Error('Не удалось получить состояние подключения.')
  return response.json() as Promise<Status>
}

export function InstagramSync() {
  const router = useRouter()
  const [state, setState] = useState<Status>()
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    status()
      .then(setState)
      .catch(() => setMessage('Не удалось проверить подключение Instagram.'))
  }, [])
  async function send(action: Exclude<Action, 'tick'>) {
    if (busy) return
    if (
      action === 'disconnect' &&
      !window.confirm('Удалить токен с сайта? Уже добавленные видео останутся.')
    )
      return
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Underwood-Admin': '1' },
        body: JSON.stringify(action === 'connect' ? { action, token } : { action }),
      })
      const data = await response.json()
      if (!response.ok) {
        setMessage(data.error || 'Не удалось выполнить запрос.')
        return
      }
      setToken('')
      setState(await status())
      if (action === 'archive' || action === 'sync') {
        setMessage(
          action === 'archive'
            ? 'Добавлено в черновики — ' + data.count
            : 'Опубликовано новых роликов — ' + data.count,
        )
        router.refresh()
      }
    } catch {
      setMessage('Не удалось получить ответ. Обновите страницу для проверки.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="instagram-sync" aria-label="Синхронизация Instagram">
      <div className="instagram-sync__row">
        <strong>Instagram {state && '@' + state.username}</strong>
        {state && (
          <span>
            {!state.connected
              ? 'Нет подключения'
              : state.enabled && state.scheduled
                ? 'Автопубликация каждые 15 минут'
                : 'Автопубликация выключена'}
          </span>
        )}
        <Link href="/admin/collections/videos?where[and][0][products][exists]=false">
          Без привязки к растениям
        </Link>
      </div>
      {state && (
        <fieldset disabled={busy}>
          {state.connected && (
            <>
              <p>
                {state.checkedAt
                  ? 'Последняя проверка новых роликов — ' +
                    new Date(state.checkedAt).toLocaleString('ru-RU') +
                    '. Добавлено — ' +
                    state.count +
                    '.'
                  : 'Новые ролики ещё не проверяли.'}
              </p>
              <p>
                Проверка публикует ролики, вышедшие с момента подключения, в том числе за время
                паузы. Старые ролики можно загрузить отдельно и проверить до публикации.
              </p>
              <div className="instagram-sync__row">
                {state.scheduled && (
                  <button type="button" onClick={() => send(state.enabled ? 'pause' : 'enable')}>
                    {state.enabled ? 'Приостановить' : 'Включить автопубликацию'}
                  </button>
                )}
                <button type="button" onClick={() => send('sync')}>
                  Синхронизировать сейчас
                </button>
                {!state.archiveDone && (
                  <button type="button" onClick={() => send('archive')}>
                    В черновики из архива · до 5 видео
                  </button>
                )}
              </div>
              {state.error && <p role="alert">{state.error}</p>}
            </>
          )}
          <details open={!state.connected}>
            <summary>
              {state.connected ? 'Управление подключением' : 'Подключить Instagram'}
            </summary>
            <p>
              В{' '}
              <a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer">
                Meta for Developers
              </a>{' '}
              выберите Instagram API с входом через Instagram. Добавьте @{state.username}, разрешите
              instagram_business_basic и создайте долгосрочный токен. Подключение само по себе
              ничего не публикует.
            </p>
            <div className="instagram-sync__row">
              <input
                type="password"
                autoComplete="new-password"
                value={token}
                placeholder="Токен доступа Instagram"
                aria-label="Токен доступа Instagram"
                onChange={(e) => setToken(e.target.value)}
              />
              <button type="button" disabled={!token.trim()} onClick={() => send('connect')}>
                {state.connected ? 'Заменить токен и приостановить' : 'Подключить'}
              </button>
              {state.connected && (
                <button type="button" onClick={() => send('disconnect')}>
                  Отключить аккаунт
                </button>
              )}
            </div>
          </details>
        </fieldset>
      )}
      <div role="status">{busy ? 'Запрос выполняется…' : message}</div>
    </section>
  )
}

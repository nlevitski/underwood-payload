// The standalone server is a single Node process. Only this process can
// request a scheduled check. A local HTTP request gives Next a cache context.
import { randomUUID } from 'node:crypto'
import { isMainThread } from 'node:worker_threads'

const key = randomUUID()
const url = 'http://127.0.0.1:' + process.env.PORT + '/api/videos/instagram/sync'
async function tick() {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Instagram-Tick': key },
      body: JSON.stringify({ action: 'tick' }),
      redirect: 'error',
      signal: AbortSignal.timeout(180000),
    })
    await response.body?.cancel()
    if (!response.ok) console.warn('Instagram check failed', response.status)
    else if (process.uptime() < 240) console.info('Instagram scheduler ready')
  } catch {
    console.warn('Instagram scheduler could not reach Payload')
  }
}
if (isMainThread) {
  process.env.INSTAGRAM_TICK_KEY = key
  setTimeout(tick, 15000).unref()
  setInterval(tick, 15 * 60 * 1000).unref()
}

import { expect, test } from '@playwright/test'

test('video feed stops at both ends and keeps one player on resize', async ({ page }) => {
  // Test the site's navigation independently of third-party availability.
  await page.route(/https:\/\/www\.(instagram|tiktok)\.com\//, (route) =>
    route.fulfill({ body: '<html></html>', contentType: 'text/html' }),
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (url: string) => {
          document.body.dataset.copied = url
        },
      },
    })
  })
  await page.goto('http://localhost:3005/videos')
  const feed = page.getByRole('region', { name: 'Лента видео' })
  await expect(feed).toBeVisible()
  const player = feed.locator('iframe')
  if (!(await player.count())) {
    await expect(feed.getByText('Готовим первые видео для сайта')).toBeVisible()
    return
  }
  await expect(player).toHaveCount(1)
  const previous = feed.getByRole('button', { name: 'Предыдущее видео' })
  const next = feed.getByRole('button', { name: 'Следующее видео' })
  const counter = feed.getByText(/^\d+ \/ \d+$/)
  const total = Number((await counter.innerText()).split('/')[1])
  if (total === 1) {
    await expect(previous).toHaveCount(0)
    await expect(next).toHaveCount(0)
    return
  }

  await expect(feed).toHaveAttribute('data-ready', 'true')
  await expect(previous).toBeDisabled()
  await page.keyboard.press('ArrowUp')
  await expect(counter).toHaveText(`1 / ${total}`)
  expect(await feed.evaluate((el) => el.scrollTop)).toBe(0)

  for (let position = 2; position <= total; position++) {
    await next.click()
    await expect(counter).toHaveText(`${position} / ${total}`)
  }
  await expect(page).toHaveURL(/\/videos\?video=\d+$/)
  const shared = page.url()
  const src = await player.getAttribute('src')
  await feed.getByRole('button', { name: 'Скопировать ссылку на видео' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-copied', shared)
  await page.goto(shared)
  await expect(feed).toHaveAttribute('data-ready', 'true')
  await expect(counter).toHaveText(`${total} / ${total}`)
  await expect(player).toHaveAttribute('src', src!)
  await expect(next).toBeDisabled()
  await expect(feed.getByText('Конец ленты')).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(counter).toHaveText(`${total} / ${total}`)
  await expect(player).toHaveCount(1)
  await expect
    .poll(() => feed.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight))
    .toBeLessThan(1)
  await previous.click()
  await expect(counter).toHaveText(`${total - 1} / ${total}`)
  await expect(next).toBeEnabled()
})

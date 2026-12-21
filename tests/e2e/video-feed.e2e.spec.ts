import { expect, test } from '@playwright/test'

test('video feed loops, keeps one player and retains position on resize', async ({ page }) => {
  // Test the site's navigation independently of third-party availability.
  await page.route(/https:\/\/www\.(instagram|tiktok)\.com\//, (route) =>
    route.fulfill({ body: '<html></html>', contentType: 'text/html' }),
  )
  await page.goto('http://localhost:3005/videos')
  const feed = page.getByRole('region', { name: 'Лента видео' })
  await expect(feed).toBeVisible()
  const player = feed.locator('iframe')
  if (!(await player.count())) {
    await expect(feed.getByText('Готовим первые видео для сайта')).toBeVisible()
    return
  }
  await expect(player).toHaveCount(1)
  const first = await player.getAttribute('src')
  const previous = feed.getByRole('button', { name: 'Предыдущее видео' })
  if (!(await previous.count())) return
  await expect(feed).toHaveAttribute('data-ready', 'true')
  await previous.click()
  await expect(player).not.toHaveAttribute('src', first!)
  const last = await player.getAttribute('src')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(player).toHaveAttribute('src', last!)
  await page.keyboard.press('ArrowDown')
  await expect(player).toHaveAttribute('src', first!)
  await expect(player).toHaveCount(1)
  await feed.getByRole('button', { name: 'Следующее видео' }).click()
  await expect(player).not.toHaveAttribute('src', first!)
})

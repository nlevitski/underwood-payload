import { expect, test } from '@playwright/test'

const url = `${process.env.TEST_SITE || 'http://localhost:3005'}/gallery`
test.describe('Nursery photos', () => {
  test.setTimeout(90000)
  for (const width of [1440, 390]) {
    test(`thumbnail selection, zoom and focus return at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 960 })
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      const stage = page.locator('.nursery-stage')
      const rail = page.getByRole('group', { name: 'Миниатюры фотографий' })
      const thumbs = rail.getByRole('link')
      const controls = page.locator('.nursery-controls')
      const viewer = page.locator('.nursery-viewer')
      await expect(stage.locator('.swiper-initialized')).toBeVisible({ timeout: 20000 })
      const count = await thumbs.count()
      test.skip(count < 3, 'Needs three gallery photos')
      await expect(controls.getByRole('button').first()).toBeDisabled()
      await thumbs.nth(1).click()
      await expect(controls).toContainText(`2/${count}`)
      await stage.getByRole('link').click()
      await expect(viewer.locator('.pswp__counter')).toHaveText(`2 / ${count}`)
      await viewer.getByTitle('Изменить масштаб').click()
      await expect(viewer).toHaveClass(/pswp--zoomed-in/)
      await viewer.getByTitle('Следующее фото').click()
      await expect(viewer.locator('.pswp__counter')).toHaveText(`3 / ${count}`)
      await viewer.getByTitle('Закрыть галерею').click()
      await expect(viewer).toHaveCount(0)
      await expect(thumbs.nth(2)).toHaveAttribute('aria-current', 'true')
      await expect(stage.getByRole('link')).toBeFocused()
      await page.keyboard.press('ArrowLeft')
      await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true')
      await thumbs.last().click()
      await expect(controls.getByRole('button').last()).toBeDisabled()
      await expect(thumbs.last()).toBeInViewport()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    })
  }
})

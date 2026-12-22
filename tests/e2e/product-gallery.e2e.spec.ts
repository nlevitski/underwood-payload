import { expect, test } from '@playwright/test'

test('gallery preserves the selected slide and leaves the product link usable', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.goto('http://localhost:3005/catalog', { waitUntil: 'domcontentloaded' })
  const second = page.getByRole('button', { name: /^Показать фото 2 из/ }).first()
  test.skip(!(await second.count()), 'Requires a catalog item with multiple photos')
  const slider = second.locator('../..')
  const gallery = page.locator('.product-gallery')
  await expect(slider.locator('.swiper-initialized')).toBeVisible()
  await second.click()
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  await slider.getByRole('button', { name: /Открыть галерею/ }).click()
  await expect(gallery.locator('.pswp__counter')).toHaveText(/^2 \/ /)
  await expect(gallery).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(gallery.locator('.pswp__counter')).toHaveText(/^1 \/ /)
  await page.keyboard.press('Escape')
  await expect(gallery).toHaveCount(0)
  await expect(second).toHaveAttribute('aria-pressed', 'false')
  await slider.locator('.swiper').click()
  await page.waitForURL(/\/catalog\//)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.swiper').first().click()
  await expect(gallery).toBeFocused()
  await gallery.getByTitle('Закрыть галерею').click()
  await expect(gallery).toHaveCount(0)
})

test.describe('Product server rendering', () => {
  test.use({ javaScriptEnabled: false })

  test('catalog photos still link to visible product details without scripts', async ({ page }) => {
    await page.goto('http://localhost:3005/catalog', { waitUntil: 'domcontentloaded' })
    const card = page.getByRole('link', { name: /^Открыть страницу товара / }).first()
    const photo = card.locator('..').locator('img').first()
    const rect = await photo.boundingBox()
    if (!rect) throw new Error('No catalog photo')
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2)
    await page.waitForURL(/\/catalog\//)
    const details = page.locator('main h1').locator('../..')
    await expect(details).toHaveCSS('opacity', '1')
    await expect(details).toContainText('BYN')
    await expect(page.locator('main img').first()).toBeVisible()
  })
})

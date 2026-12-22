import { expect, test } from '@playwright/test'

const catalogUrl = `${process.env.TEST_SITE || 'http://localhost:3005'}/catalog`

test('gallery preserves the selected slide and leaves the product link usable', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.goto(catalogUrl, { waitUntil: 'domcontentloaded' })
  const second = page.getByRole('button', { name: /^Показать фото 2 из/ }).first()
  test.skip(!(await second.count()), 'Requires a catalog item with multiple photos')
  const slider = second.locator('../..')
  const gallery = page.locator('.product-gallery')
  await expect(slider.locator('.swiper-initialized')).toBeVisible()
  await second.hover()
  await expect(slider.locator('.swiper-slide-active')).toHaveAttribute('aria-label', /^2 из/)
  await second.click()
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  await expect(gallery).toHaveCount(0)
  await slider.getByRole('button', { name: /Открыть галерею/ }).click()
  await expect(gallery.locator('.pswp__counter')).toHaveText(/^2 \/ /)
  await expect(gallery).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(gallery.locator('.pswp__counter')).toHaveText(/^1 \/ /)
  await page.keyboard.press('Escape')
  await expect(gallery).toHaveCount(0)
  await expect(second).toHaveAttribute('aria-pressed', 'false')
  const title = slider.locator('../..').locator('h3')
  await title.scrollIntoViewIfNeeded()
  const rect = await title.boundingBox()
  if (!rect) throw new Error('No product title')
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2)
  await page.waitForURL(/\/catalog\//, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.swiper-initialized').first()).toBeVisible()
  const photo = page.getByRole('button', { name: /Открыть галерею/ }).first()
  await photo.click()
  const y = await page.evaluate(() => window.scrollY)
  await gallery.getByTitle('Закрыть галерею').click()
  await page.mouse.wheel(0, 250)
  await expect(gallery).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(y)

  await page.setViewportSize({ width: 390, height: 844 })
  await photo.click()
  await expect(gallery).toBeFocused()
  await gallery.getByTitle('Закрыть галерею').click()
  await expect(gallery).toHaveCount(0)
})

test.describe('Product server rendering', () => {
  test.use({ javaScriptEnabled: false })

  test('catalog photos still link to visible product details without scripts', async ({ page }) => {
    test.setTimeout(90000)
    await page.goto(catalogUrl, { waitUntil: 'domcontentloaded' })
    const card = page.getByRole('link', { name: /^Открыть страницу товара / }).first()
    const photo = card.locator('..').locator('img').first()
    await expect(photo).toBeVisible()
    // The top square of the card is the photo, even when the gallery cannot load.
    const center = await photo.evaluate((img) => img.clientWidth / 2)
    await card.click({ position: { x: center, y: center } })
    await page.waitForURL(/\/catalog\//, { waitUntil: 'domcontentloaded' })
    const details = page.locator('main h1').locator('../..')
    await expect(details).toHaveCSS('opacity', '1')
    await expect(details).toContainText('BYN')
    await expect(page.locator('main img').first()).toBeVisible()
  })
})

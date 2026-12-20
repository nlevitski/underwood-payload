import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('can go on homepage', async ({ page }) => {
    await page.goto('http://localhost:3005')

    await expect(page).toHaveTitle(/Питомник растений Underwood/)

    const heading = page.locator('h1').first()

    await expect(heading).toHaveText('Underwood')
  })
})

import { expect, test } from '@playwright/test'

// Spec 025: signs (єОселя, shelter, backup power) and places in the catalog filters. Runs in `pnpm ui-check` (demo data).

const cards = 'main ul article'

test('signs and places filter the catalog and stay in the URL', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/catalog')
  const form = page.getByRole('complementary', { name: 'Фільтри' })
  await form.getByText('Укриття', { exact: true }).click()
  await form.getByRole('tab', { name: 'Мікрорайони' }).click()
  await form.getByRole('checkbox', { name: 'Оболонь', exact: true }).check()
  await form.getByRole('tab', { name: 'Метро' }).click()
  await form.getByRole('checkbox', { name: 'Позняки', exact: true }).check()
  await expect(form.getByRole('button', { name: 'Прибрати: Оболонь' })).toBeVisible()
  // only the fields scroll, never the panel around them
  expect(await form.evaluate((el) => el.scrollTop)).toBe(0)
  await page.screenshot({ path: 'e2e/screenshots/025/filters-open.png' })
  await form.getByRole('button', { name: 'Показати' }).click()

  await expect(page).toHaveURL(/amenities=shelter/)
  const query = new URL(page.url()).searchParams
  expect(query.getAll('microdistrict')).toEqual(['Оболонь'])
  expect(query.getAll('metro')).toEqual(['Позняки'])
  const list = page.locator(cards)
  await expect(list.first()).toBeVisible()
  for (const card of await list.all()) await expect(card.getByText('Укриття')).toBeVisible()

  // removing a chip and applying drops the place
  await form.getByRole('button', { name: 'Прибрати: м. Позняки' }).click()
  await form.getByRole('button', { name: 'Показати' }).click()
  await expect(page).not.toHaveURL(/metro=/)
})

test('єОселя is offered only where it can apply', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/catalog?deal=rent_long')
  const form = page.getByRole('complementary', { name: 'Фільтри' })
  await expect(form.getByText('Укриття', { exact: true })).toBeVisible()
  await expect(form.getByText('єОселя', { exact: true })).toHaveCount(0)
})

test('phone: the filter sheet with the location tabs', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/catalog?microdistrict=Оболонь&microdistrict=Поділ&amenities=shelter')
  await page.getByRole('button', { name: 'Фільтри (2)' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('tab', { name: 'Мікрорайони' }).scrollIntoViewIfNeeded()
  await expect(sheet.getByLabel('Поділ', { exact: true })).toBeChecked()
  const overflow = await sheet.evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await page.screenshot({ path: 'e2e/screenshots/025/filters-phone.png' })
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('all places are listed and the form works', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/catalog')
    const form = page.getByRole('complementary', { name: 'Фільтри' })
    await form.getByLabel('Поділ', { exact: true }).check()
    await form.getByRole('button', { name: 'Показати' }).click()
    await expect(page).toHaveURL(/microdistrict=/)
    await expect(page.locator(cards).first()).toBeVisible()
  })
})

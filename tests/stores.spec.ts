import { test, expect } from './preview'

test.use({ hasTouch: true })

for (const width of [390, 1280]) test('store prices in batch and inline at ' + width, async ({ page, browserName }) => {
  await page.setViewportSize({ width, height: 800 })
  await page.goto('/dashboard/products')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  for (const [type, price] of [['Wholesale', '104.50'], ['Consignment', '110']]) {
    await button('Store pricing').click()
    await page.getByLabel('Store name').fill('Example Cafe')
    await page.getByRole('dialog').getByLabel('Sale type').selectOption(type)
    await page.getByLabel('Price per can').fill(price)
    await button('Save rate').click()
  }
  await page.getByRole('link', { name: 'Orders', exact: true }).click()
  await button('Batch entry').click()
  const row = page.getByRole('group', { name: 'Sale 1' })
  const name = row.getByLabel('Customer')
  await name.fill('cafe')
  const option = page.getByRole('option', { name: /Example Cafe.*Wholesale/ })
  if (width === 390 && browserName === 'webkit') {
    // Windows WebKit reports CSS pixels but dispatches touch in viewport pixels.
    await expect(option).toBeVisible()
    const point = await option.evaluate(el => {
      const rect = el.getBoundingClientRect()
      const x = rect.x + rect.width / 2
      const y = rect.y + rect.height / 2
      return { hit: el.contains(document.elementFromPoint(x, y)), x: x / innerWidth, y: y / innerHeight }
    })
    expect(point.hit).toBe(true)
    await page.touchscreen.tap(point.x * width, point.y * 800)
  } else if (width === 390) await option.tap()
  else await option.click()
  await expect(row.getByLabel('Sale type')).toHaveValue('Wholesale')
  await row.getByLabel('Total cans').fill('2')
  await expect(row.getByLabel('Total cost')).toHaveValue('209.00')
  await row.getByLabel('Sale type').selectOption('Consignment')
  await expect(row.getByLabel('Total cost')).toHaveValue('220.00')
  await row.getByLabel('Total cost').fill('180')
  await row.getByLabel('Sale type').selectOption('Wholesale')
  await expect(row.getByLabel('Total cost')).toHaveValue('180')
  await button('Cancel').click()
  await button('Add sale').click()
  const customer = page.getByLabel('Customer #1044')
  await customer.fill('exam')
  await customer.press('ArrowDown')
  await customer.press('Enter')
  await expect(customer).toHaveValue('Example Cafe')
  await expect(page.locator('.chosen-store')).toContainText('Consignment')
  await page.getByRole('button', { name: /^Order #1044,/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Strawberry Hibiscus', { exact: true }).fill('2')
  await dialog.getByLabel('Ginger Lemon', { exact: true }).fill('1')
  await dialog.getByText('Done').click()
  await expect(page.getByLabel('Cost #1044')).toHaveValue('₱330')
  await button('Save').click()
  await expect(page.locator('.new-sale')).toHaveCount(0)
})

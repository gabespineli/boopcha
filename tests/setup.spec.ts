import { test, expect } from '@playwright/test'

test('private link submits matching PINs without an email or a token in the request URL', async ({ page }) => {
  const token = 'a'.repeat(43)
  await page.route('**/auth/login', route => route.fulfill({ status: 204 }))
  await page.goto('/login?mode=setup#' + token)
  await expect(page.locator('input[name=email]')).toHaveCount(0)
  await page.getByLabel('6-digit PIN').fill('012345')
  await page.getByLabel('Confirm PIN').fill('012344')
  const submit = page.getByRole('button', { name: 'Save PIN and sign in' })
  await submit.click()
  await expect(page.locator('form [role=alert]')).toContainText('match')
  await page.getByLabel('Confirm PIN').fill('012345')
  const sent = page.waitForRequest('**/auth/login')
  await submit.click()
  const request = await sent
  expect(new URLSearchParams(request.postData()!).get('token')).toBe(token)
  expect(request.url()).not.toContain(token)
  expect(page.url()).not.toContain(token)
})

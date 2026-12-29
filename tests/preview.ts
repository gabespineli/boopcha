import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

// Keep the dated sample data in the default sales view after the calendar rolls over.
export const test = base.extend({
  page: async ({ page }, runWithPage) => {
    await page.addInitScript(() => sessionStorage.setItem('boopcha-demo', '1'))
    await page.clock.setFixedTime(new Date('2026-12-29T12:00:00+08:00'))
    await runWithPage(page)
  },
})

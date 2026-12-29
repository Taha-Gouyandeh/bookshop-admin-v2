import { test as base, expect } from '@playwright/test'
export const identity = {
  id: '1',
  first_name: 'Test',
  last_name: 'Admin',
  accessToken: 'test-access',
  refreshToken: 'test-refresh',
  permission_list: [],
}
export const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40"><text x="5" y="25">1234</text></svg>'
export const test = base.extend<{ calls: string[] }>({
  calls: [
    async ({ page }, use) => {
      const calls: string[] = []
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url())
        if (url.origin === 'http://127.0.0.1:4173') return route.continue()
        calls.push(url.pathname)
        if (url.hostname !== 'api.mahdibookshop.com') return route.abort()
        if (url.pathname === '/product/admin')
          return route.fulfill({
            json: { data: [], total: 0, current_page: 1, per_page: 10 },
          })
        if (url.pathname === '/product/admin/123')
          return route.fulfill({
            json: {
              data: { id: '123', status: 'active', is_auto_price: true },
            },
          })
        if (url.pathname === '/pricing')
          return route.fulfill({ json: { data: [] } })
        const responses: Record<string, unknown> = {
          '/captcha': { id: 'challenge', captcha: svg },
          '/admin/login': identity,
          '/admin/login-otp': identity,
          '/otp/send': {},
          '/admin/refreshToken': identity,
        }
        if (!Object.hasOwn(responses, url.pathname)) return route.abort()
        return route.fulfill({ json: { data: responses[url.pathname] } })
      })
      await use(calls)
    },
    { auto: true },
  ],
})
export { expect }

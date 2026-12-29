import { expect, test } from './fixture'
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (location.pathname !== '/login')
      sessionStorage.setItem(
        'bookshop.session',
        JSON.stringify({
          id: '1',
          accessToken: 'expired',
          refreshToken: 'test-refresh',
        }),
      )
  })
})

for (const width of [1440, 1024, 768, 375]) {
  for (const theme of ['light', 'dark'] as const) {
    test(
      width + 'px ' + theme + ' dashboard and login, both directions',
      async ({ page }) => {
        await page.setViewportSize({ width, height: width === 375 ? 812 : 900 })
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
        for (const path of ['/', '/login']) {
          if (path === '/login')
            await page.evaluate(() => sessionStorage.clear())
          await page.goto(path)
          for (const locale of ['fa', 'en']) {
            const root = page.locator('html')
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
            if (locale === 'en')
              await page.getByRole('button', { name: 'English' }).click()
            await expect(root).toHaveAttribute('lang', locale)
            await expect(root).toHaveAttribute(
              'dir',
              locale === 'fa' ? 'rtl' : 'ltr',
            )
            await expect(root).toHaveCSS('color-scheme', theme)
            await page.evaluate(() => document.fonts.ready)
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(width)
            if (process.env.CAPTURE && [375, 1440].includes(width)) {
              await page.screenshot({
                path:
                  'screenshots/' +
                  (path === '/' ? 'dashboard' : 'login') +
                  '-' +
                  locale +
                  '-' +
                  theme +
                  '-' +
                  width +
                  '.png',
                fullPage: true,
              })
            }
            if (path === '/') {
              if (width >= 1024) {
                const box = await page.locator('aside').boundingBox()
                expect(box?.x).toBe(locale === 'fa' ? width - 256 : 0)
              } else {
                await page
                  .getByRole('button', {
                    name: locale === 'fa' ? 'منوی اصلی' : 'Navigation',
                  })
                  .click()
                const drawer = page.getByRole('dialog')
                await expect(drawer).toBeVisible()
                const box = await drawer.boundingBox()
                expect(box?.x).toBe(locale === 'fa' ? width - 304 : 0)
                await page.keyboard.press('Escape')
                await expect(drawer).toBeHidden()
              }
            } else {
              await page
                .getByLabel(
                  locale === 'fa' ? 'نمایش رمز عبور' : 'Show password',
                )
                .click()
              await expect(page.locator('#password')).toHaveAttribute(
                'type',
                'text',
              )
              await page.getByRole('tab').last().click()
              await expect(page.locator('#password')).toHaveCount(0)
              await expect(
                page.getByRole('button', {
                  name: locale === 'fa' ? 'ارسال کد' : 'Send code',
                }),
              ).toBeVisible()
              await page.getByRole('tab').first().click()
            }
          }
          await page.getByRole('button', { name: 'فارسی' }).click()
        }
      },
    )
  }
}
test('keyboard navigation, groups, compact sidebar and profile', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'English' }).press('Enter')
  const group = page.getByRole('button', { name: 'Catalog' })
  await group.press('Space')
  await expect(group).toHaveAttribute('aria-expanded', 'false')
  await group.press('Enter')
  await page.getByRole('button', { name: 'Collapse sidebar' }).press('Enter')
  await page.reload()
  await expect(
    page.getByRole('button', { name: 'Expand sidebar' }),
  ).toBeVisible()
  await expect(page.locator('aside')).toHaveCSS('width', '80px')
  await page
    .locator('aside')
    .getByRole('link', { name: 'Products' })
    .press('Enter')
  await expect(page).toHaveURL(/\/product$/)
  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible()
  await expect(page.locator('aside [aria-current=page]')).toHaveAttribute(
    'aria-label',
    'Products',
  )
  await page
    .getByRole('button', { name: 'Administrator profile' })
    .press('Enter')
  await expect(page.getByRole('menuitem').first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('tab').first().press('ArrowRight')
  await expect(page.getByRole('tab').last()).toHaveAttribute(
    'aria-selected',
    'true',
  )
})
test('system theme and persistent overrides', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await page.getByRole('button', { name: 'English' }).click()
  const root = page.locator('html')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(root).toHaveCSS('color-scheme', 'light')
  const button = page.getByRole('button', { name: 'Theme' })
  await button.click()
  await page.getByRole('menuitemradio', { name: 'Dark' }).click()
  await page.reload()
  await expect(button).toBeVisible()
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await button.click()
  await page.getByRole('menuitemradio', { name: 'Light' }).click()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(root).toHaveCSS('color-scheme', 'light')
})
test('mobile navigation and nested legacy breadcrumbs', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByRole('button', { name: 'English' }).click()
  await page.getByRole('button', { name: 'Navigation' }).press('Enter')
  await page
    .getByRole('dialog')
    .getByRole('link', { name: 'Publishers' })
    .click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page).toHaveURL(/\/publisher$/)
  await page.setViewportSize({ width: 1024, height: 812 })
  await page.goto('/product/edit/123')
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumbs' })
  await expect(crumbs.getByRole('link', { name: 'Products' })).toHaveAttribute(
    'href',
    '/product',
  )
  await expect(crumbs.getByText('Edit')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Edit product' }),
  ).toBeVisible()
  await page.goto('/payment')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Page not found',
  )
})

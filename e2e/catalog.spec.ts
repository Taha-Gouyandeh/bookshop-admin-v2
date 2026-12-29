import { test, expect, identity } from './fixture'
import type { Page } from '@playwright/test'

const created_at = '2025-03-21T11:00:00Z'
function item(id: string, name: string) {
  return { id, name, created_at, status: 'active' }
}
const rate = {
  size: 'Royal',
  price: '2400',
  bookbinding_price: '180000',
  is_multi_color: false,
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((session) => {
    sessionStorage.setItem('bookshop.session', JSON.stringify(session))
    localStorage.setItem(
      'bookshop.preferences',
      JSON.stringify({ state: { locale: 'en' }, version: 0 }),
    )
  }, identity)
})
async function mockCatalog(page: Page) {
  const categories = [item('1', 'Art & Design')]
  const children = [item('2', 'Illustration')]
  const publishers = [item('1', 'Garden Press')]
  const rates = [{ ...rate, id: '1', created_at }]
  const calls: {
    path: string
    method: string
    params: Record<string, string>
    body: unknown
  }[] = []
  await page.route(
    /https:\/\/api\.mahdibookshop\.com\/(category|publisher|pricing)\b/,
    async (route) => {
      const req = route.request()
      const { pathname: path, searchParams } = new URL(req.url())
      const params = Object.fromEntries(searchParams)
      const method = req.method()
      const body = req.postDataJSON()
      calls.push({ path, method, params, body })
      expect(req.headers().authorization).toBe('Bearer test-access')
      const json = (data: unknown) => route.fulfill({ json: data })
      if (method === 'GET') {
        if (path === '/pricing') return json({ data: rates })
        if (path === '/pricing/1') return json({ data: rates[0] })
        if (path === '/category/1') return json({ ...categories[0], children })
        if (path === '/category/2')
          return json({ ...children[0], parent: categories[0], children: [] })
        return json({
          data: path === '/category' ? categories : publishers,
          current_page: Number(params.page),
          per_page: Number(params.per_page),
          total: 100,
        })
      }
      if (path === '/pricing') rates.push({ ...body, id: '2', created_at })
      if (path === '/pricing/1') Object.assign(rates[0]!, body)
      if (path === '/publisher') publishers.push(item('2', body.name))
      if (path === '/publisher/2' && method === 'PATCH')
        publishers[1]!.name = body.name
      if (path === '/publisher/2' && method === 'DELETE') publishers.pop()
      if (path === '/category')
        (body.parent_id ? children : categories).push(item('3', body.name))
      if (path === '/category/1') categories[0]!.name = body.name
      if (path === '/category/change-status/1')
        categories[0]!.status = 'inactive'
      return json({ data: {} })
    },
  )
  return calls
}
async function action(page: Page, name: string, operation: string) {
  await page
    .getByRole('button', { name: 'Actions ' + name, exact: true })
    .click()
  await page.getByRole('menuitem', { name: operation, exact: true }).click()
}
async function saveName(page: Page, name: string) {
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox').fill(name)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
}
test('pagination, debounced search, column selection and hierarchy preserve URL state', async ({
  page,
}) => {
  const calls = await mockCatalog(page)
  await page.goto('/category?current_page=5&per_page=10')
  await expect(page.getByRole('button', { name: 'Page 5' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page).toHaveURL(/current_page=6/)
  await page.getByRole('button', { name: 'Previous page' }).click()
  await expect(page).toHaveURL(/current_page=5/)
  await page.getByRole('combobox').selectOption('20')
  await expect(page.getByRole('button', { name: 'Page 1' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  const search = page.getByRole('searchbox')
  await search.fill('a')
  await search.fill('art')
  await expect(page).toHaveURL(/name=art/)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  expect(calls.at(-1)?.params).toEqual({
    name: 'art',
    page: '2',
    per_page: '20',
  })
  expect(calls.some((c) => c.params.name === 'a')).toBe(false)
  await page.getByRole('button', { name: 'Columns' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Created' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('columnheader', { name: 'Created' })).toHaveCount(
    0,
  )
  const root = page.url()
  await page.getByRole('link', { name: 'Art & Design' }).click()
  const href = await page
    .getByRole('link', { name: 'New product' })
    .getAttribute('href')
  expect(new URL(href!, page.url()).searchParams.get('categoryName')).toBe(
    'Art & Design',
  )
  await page.getByRole('link', { name: 'Illustration' }).click()
  await expect(
    page.getByRole('navigation', { name: 'Category hierarchy' }),
  ).toContainText('Art & Design')
  await page.getByRole('link', { name: 'Back to parent' }).click()
  await page
    .getByRole('navigation', { name: 'Category hierarchy' })
    .getByRole('link', { name: 'Categories' })
    .click()
  await expect(page).toHaveURL(root)
  await expect(search).toHaveValue('art')
})
test('category root and child writes, rename, status confirmation and targeted refetch', async ({
  page,
}) => {
  const calls = await mockCatalog(page)
  await page.goto('/category')
  await page.getByRole('button', { name: 'Add category' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toHaveText('Enter a name.')
  await saveName(page, 'History')
  await expect(page.getByRole('link', { name: 'History' })).toBeVisible()
  await action(page, 'Art & Design', 'Edit')
  await saveName(page, 'Arts')
  await action(page, 'Arts', 'Deactivate')
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByText('Inactive')).toBeVisible()
  await page.getByRole('link', { name: 'Arts' }).click()
  await page.getByRole('button', { name: 'Add subcategory' }).click()
  await saveName(page, 'Sculpture')
  await expect(page.getByRole('link', { name: 'Sculpture' })).toBeVisible()
  expect(
    calls
      .filter((c) => c.method !== 'GET')
      .map((c) => [c.method, c.path, c.body]),
  ).toEqual([
    ['POST', '/category', { name: 'History' }],
    ['PATCH', '/category/1', { name: 'Arts' }],
    ['PATCH', '/category/change-status/1', null],
    ['POST', '/category', { name: 'Sculpture', parent_id: '1' }],
  ])
  expect(
    calls.filter((c) => c.path === '/category/1' && c.method === 'GET'),
  ).toHaveLength(2)
})
test('publishers create, edit, handle dependency conflict and confirm deletion', async ({
  page,
}) => {
  const calls = await mockCatalog(page)
  await page.goto('/publisher')
  await page.getByRole('button', { name: 'Add publisher' }).click()
  await saveName(page, 'River Press')
  await action(page, 'River Press', 'Edit')
  await saveName(page, 'Sky Press')
  await action(page, 'Sky Press', 'Delete')
  expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
  await page.route(
    '**/publisher/2',
    (route) => route.fulfill({ status: 409, json: {} }),
    { times: 1 },
  )
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('linked')
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('alertdialog')).toBeHidden()
  await expect(page.getByText('Sky Press')).toHaveCount(0)
  expect(
    calls.filter((c) => c.method !== 'GET').map((c) => [c.method, c.body]),
  ).toEqual([
    ['POST', { name: 'River Press' }],
    ['PATCH', { name: 'Sky Press' }],
    ['DELETE', null],
  ])
})
test('validation, network failure, draft retention and permission denial', async ({
  page,
}) => {
  await mockCatalog(page)
  await page.goto('/publisher')
  await action(page, 'Garden Press', 'Edit')
  await page.route('**/publisher/1', (route) => route.abort())
  await page.getByRole('textbox').fill('Revised')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toContainText('uncertain')
  await expect(page.getByRole('textbox')).toHaveValue('Revised')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.route('https://api.mahdibookshop.com/pricing', (route) =>
    route.fulfill({ status: 403, json: {} }),
  )
  await page.goto('/pricing')
  await expect(page.getByRole('alert')).toContainText('permission')
  await expect(page).toHaveURL(/pricing$/)
})
test('pricing create and edit preserve decimal strings, flags, and reject malformed amounts', async ({
  page,
}) => {
  const calls = await mockCatalog(page)
  await page.goto('/pricing')
  await page.getByRole('button', { name: 'Add pricing' }).click()
  await page.getByLabel('Book size').fill('Pocket')
  await page.getByLabel('Page price').fill('12.50')
  await page.getByLabel('Bookbinding price').fill('٠٠١٢٣٤٥')
  await page.getByLabel('Printing').selectOption('true')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toContainText('digits')
  await page.getByLabel('Page price').fill('۲۵۰۰')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Pocket')).toBeVisible()
  await action(page, 'Royal', 'Edit')
  await expect(page.getByLabel('Page price')).toHaveValue(rate.price)
  await page.getByLabel('Page price').fill('90071992547409931234')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('90,071,992,547,409,931,234')).toBeVisible()
  expect(
    calls
      .filter((c) => c.method !== 'GET')
      .map((c) => [c.method, c.path, c.body]),
  ).toEqual([
    [
      'POST',
      '/pricing',
      {
        size: 'Pocket',
        price: '2500',
        bookbinding_price: '0012345',
        is_multi_color: true,
      },
    ],
    ['PATCH', '/pricing/1', { ...rate, price: '90071992547409931234' }],
  ])
  expect(calls.every((c) => Object.keys(c.params).length === 0)).toBe(true)
})
const examples = {
  category: [
    'ادبیات داستانی',
    'تاریخ و تمدن',
    'فلسفه و منطق',
    'هنر و معماری',
    'کودک و نوجوان',
    'روان‌شناسی',
    'علوم اجتماعی',
    'زبان و ادبیات فارسی',
    'علوم پایه',
    'زندگی‌نامه',
  ],
  publisher: [
    'نشر آفتاب',
    'انتشارات سپیدار',
    'نشر پارسیان',
    'نشر روزنه',
    'انتشارات آبان',
    'نشر فرهنگ',
    'انتشارات روشن',
    'نشر بهار',
    'نشر ارغوان',
    'انتشارات قلم',
  ],
  pricing: ['رقعی', 'وزیری', 'جیبی', 'رحلی', 'خشتی', 'پالتویی'],
}
for (const theme of ['light', 'dark'] as const) {
  test(
    'catalog responsive layouts and screenshots ' + theme,
    async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      for (const key of ['category', 'publisher', 'pricing'] as const) {
        const data = examples[key].map((name, i) => {
          const base = {
            ...item(String(i), name),
            created_at: '2025-05-' + String(28 - i * 2).padStart(2, '0'),
            status: i % 4 === 2 ? 'inactive' : 'active',
          }
          return key === 'pricing'
            ? {
                ...base,
                size: name,
                price: String(2500 + i * 500),
                bookbinding_price: String(145000 + i * 15000),
                is_multi_color: i % 2 === 1,
              }
            : base
        })
        await page.route('**/' + key + '*', (route) =>
          route.request().url().startsWith('https://api.')
            ? route.fulfill({
                json:
                  key === 'pricing'
                    ? { data }
                    : { data, total: 96, per_page: 10, current_page: 1 },
              })
            : route.fallback(),
        )
        await page.goto('/' + key)
        await expect(page.getByRole('table')).toBeVisible()
        await page.getByRole('button', { name: 'فارسی', exact: true }).click()
        for (const locale of ['fa', 'en']) {
          if (locale === 'en')
            await page.getByRole('button', { name: 'English' }).click()
          await expect(page.locator('html')).toHaveAttribute('lang', locale)
          await expect(page.locator('html')).toHaveCSS('color-scheme', theme)
          for (const width of [1440, 1024, 768, 375]) {
            await page.setViewportSize({
              width,
              height: width === 375 ? 812 : 960,
            })
            await page.evaluate(() => document.fonts.ready)
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(width)
            if (process.env.CAPTURE_CATALOG && [375, 1440].includes(width))
              await page.screenshot({
                path:
                  'screenshots/' +
                  key +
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
        }
      }
    },
  )
}

test('publisher search empty state, clearing, and a denied write keep the list usable', async ({
  page,
}) => {
  const calls = await mockCatalog(page)
  await page.route('https://api.mahdibookshop.com/publisher?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    if (params.get('name') === 'none')
      return route.fulfill({
        json: { current_page: 1, per_page: 10, total: 0, data: [] },
      })
    return route.fallback()
  })
  await page.goto('/publisher')
  await page.getByRole('searchbox').fill('none')
  await expect(page.getByText('No matches found')).toBeVisible()
  await page.getByRole('searchbox').clear()
  await expect(page.getByText('Garden Press')).toBeVisible()
  await page.route('https://api.mahdibookshop.com/publisher/1', (route) =>
    route.fulfill({ status: 403, json: {} }),
  )
  await action(page, 'Garden Press', 'Edit')
  await page.getByRole('textbox').fill('Updated')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toContainText('permission')
  await expect(page.getByRole('textbox')).toHaveValue('Updated')
  expect(calls.filter((c) => c.method === 'GET')).toHaveLength(2)
})
test('raw branch search keeps root parameters separate and never filters children locally', async ({
  page,
}) => {
  const calls = await mockCatalog(page)
  await page.goto('/category/children/1?name=design&current_page=3')
  await page.getByRole('searchbox').fill('alias')
  await expect(page).toHaveURL(/child_name=alias/)
  await expect(page.getByRole('link', { name: 'Illustration' })).toBeVisible()
  expect(calls.at(-1)?.params).toEqual({ name: 'alias' })
  await page
    .getByRole('navigation', { name: 'Category hierarchy' })
    .getByRole('link', { name: 'Categories' })
    .click()
  await expect(page.getByRole('searchbox')).toHaveValue('design')
  await expect(page.getByRole('button', { name: 'Page 3' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

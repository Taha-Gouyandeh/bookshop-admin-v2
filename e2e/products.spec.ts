import { existsSync } from 'node:fs'
import { test, expect, identity } from './fixture'
import type { Page } from '@playwright/test'

const publisher = { id: 'press', name: 'نشر سپید' }
const category = [
  { id: 'root', name: 'ادبیات', status: 'active' },
  { id: 'leaf', name: 'داستان', status: 'active' },
]
const pricing = {
  id: 'rate',
  size: 'Royal',
  price: '2400',
  bookbinding_price: '32000',
  is_multi_color: false,
}
const description =
  '<h2 dir="rtl">سفر به دنیای داستان</h2><p dir="rtl">روایتی از <strong>امید و دوستی</strong> در کوچه‌های قدیمی شهر، میان خانه‌های آجری و درختان انار.</p><blockquote><p dir="rtl">هر کتاب پنجره‌ای به جهانی دیگر است.</p></blockquote><p dir="rtl">برای مطالعه بیشتر به <a href="https://example.org/books">فهرست کتاب‌ها</a> سر بزنید.</p>'
const titles = [
  'خانه‌ای کنار دریا',
  'باغ خاموش',
  'آخرین فصل',
  'روزهای آفتابی',
  'شهر در مه',
  'سایه‌های روشن',
]
const colors = [
  '#234757',
  '#b95032',
  '#425d45',
  '#d19238',
  '#414069',
  '#82364c',
]
const books = titles.map((title, i) => ({
  id: String(i + 1),
  title,
  description,
  language: 'FA',
  publish_date: '1402',
  publisher,
  pricing,
  category,
  amount: 18 + i,
  price: String(148000 + i * 7000),
  paper_count: 240,
  author_name: ['نیلوفر مهر', 'آرش بهار', 'سارا نوری'][i % 3],
  offer: 3,
  is_auto_price: true,
  status: i % 3 === 0 ? 'inactive' : 'active',
  content: [
    { id: 'cover' + i, path: 'uploads/covers/' + i },
    { id: 'back', path: 'uploads/covers/2' },
  ],
}))
function cover(i: number) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="540"><rect width="360" height="540" fill="' +
    colors[i] +
    '"/><circle cx="180" cy="301" r="104" fill="#f3ce8d"/><path fill="#8cae9c" d="M0 375Q112 211 253 369L360 287V540H0Z"/><path fill="#122d3b" d="M0 353Q200 465 360 337V540H0Z"/><path d="M18 18H342V522H18Z" stroke="#fef4d4" fill="none"/><text x="180" y="104" font-family="sans-serif" font-size="33" fill="#fff" text-anchor="middle">' +
    titles[i] +
    '</text><text x="180" y="480" font-size="20" fill="#fef4d4" text-anchor="middle">نشر سپید</text></svg>'
  )
}
async function setup(page: Page, locale = 'en', theme = 'light') {
  await page.addInitScript(
    ({ session, locale, theme }) => {
      sessionStorage.setItem('bookshop.session', JSON.stringify(session))
      localStorage.setItem(
        'bookshop.preferences',
        JSON.stringify({ state: { locale, theme }, version: 0 }),
      )
    },
    { session: identity, locale, theme },
  )
  const state = {
    writes: [] as unknown[],
    images: [] as Buffer[],
    failUpload: false,
    failWrite: false,
    queries: [] as Record<string, string>[],
    toggles: 0,
  }
  await page.route(
    /^https:\/\/api\.mahdibookshop\.com\/(product|content|category|publisher|pricing|covers)\b/,
    async (route) => {
      const req = route.request()
      const { pathname: path, searchParams } = new URL(req.url())
      if (path.startsWith('/covers/'))
        return route.fulfill({
          contentType: 'image/svg+xml',
          body: cover(Number(path.split('/').pop())),
        })
      expect(req.headers().authorization).toBe('Bearer test-access')
      if (path === '/content') {
        expect(req.method()).toBe('POST')
        const type = req.headers()['content-type']!
        expect(type).toContain('multipart/form-data; boundary=')
        const form = await new Response(new Uint8Array(req.postDataBuffer()!), {
          headers: { 'content-type': type },
        }).formData()
        expect([...form.keys()]).toEqual(['file'])
        const file = form.get('file') as File
        expect(file.type).toBe('image/png')
        state.images.push(Buffer.from(await file.arrayBuffer()))
        if (state.failUpload) {
          state.failUpload = false
          return route.fulfill({ status: 500, json: {} })
        }
        return route.fulfill({
          json: {
            data: { id: 'new' + state.images.length, path: 'uploads/covers/1' },
          },
        })
      }
      if (req.method() !== 'GET') {
        if (path === '/product/admin/status/1') {
          expect(req.method()).toBe('PATCH')
          expect(req.postData()).toBeNull()
          state.toggles++
        } else {
          expect(path).toBe(
            req.method() === 'POST' ? '/product/admin' : '/product/admin/1',
          )
          state.writes.push(req.postDataJSON())
          if (state.failWrite) {
            state.failWrite = false
            return route.fulfill({ status: 403, json: {} })
          }
        }
        return route.fulfill({ json: { data: { id: '1' } } })
      }
      if (path === '/product/admin/1')
        return route.fulfill({ json: { data: books[0] } })
      if (path === '/pricing')
        return route.fulfill({ json: { data: [pricing] } })
      if (path === '/category/root')
        return route.fulfill({
          json: { ...category[0], children: [category[1]] },
        })
      const list = path === '/product/admin'
      if (list) state.queries.push(Object.fromEntries(searchParams))
      return route.fulfill({
        json: {
          data: list
            ? books
            : path === '/category'
              ? [category[0]]
              : [publisher],
          current_page: Number(searchParams.get('page')),
          per_page: Number(searchParams.get('per_page')),
          total: list ? 36 : 1,
        },
      })
    },
  )
  return state
}
function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}
async function image(page: Page, name = 'grid.png') {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 800
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ff0000'
    ctx.fillRect(0, 0, 400, 800)
    ctx.fillRect(1200, 0, 400, 800)
    ctx.fillStyle = '#008080'
    ctx.fillRect(400, 0, 400, 800)
    return canvas.toDataURL().split(',')[1]!
  })
  return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') }
}
test('search, page, detail, status and return to preserved list', async ({
  page,
}) => {
  const state = await setup(page)
  await page.goto('/product')
  await expect(page.getByRole('table')).toContainText('148,000')
  await page.getByRole('searchbox').fill('خانه')
  await expect(page).toHaveURL(/name=/)
  await button(page, 'Next page').click()
  await expect
    .poll(() => state.queries.at(-1))
    .toEqual({ name: 'خانه', page: '2', per_page: '10' })
  await page.getByRole('link', { name: titles[0]! }).click()
  await expect(page.locator('.book-prose strong')).toHaveText('امید و دوستی')
  await expect(page.locator('main dl')).toContainText('148,000')
  await button(page, 'Activate').click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Activate' })
    .click()
  await expect.poll(() => state.toggles).toBe(1)
  await page
    .getByRole('navigation', { name: 'Breadcrumbs' })
    .getByText('Products')
    .click()
  await expect(page.getByRole('searchbox')).toHaveValue('خانه')
  await expect(page).toHaveURL(/current_page=2/)
})
test('edit preserves inactive status, media, HTML and draft after denial', async ({
  page,
}) => {
  const state = await setup(page)
  state.failWrite = true
  await page.goto('/product/edit/1')
  await expect(page.locator('.tiptap strong')).toHaveText('امید و دوستی')
  await page.locator('#title').fill('Edited title')
  await button(page, 'Cancel').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await button(page, 'Save').click()
  await expect(
    page.getByText('You do not have permission for this action.'),
  ).toBeVisible()
  await expect(page.locator('#title')).toHaveValue('Edited title')
  await button(page, 'Save').click()
  await expect(page).toHaveURL(/product\/info\/1/)
  expect(state.writes).toHaveLength(2)
  expect(state.writes[1]).toMatchObject({
    title: 'Edited title',
    status: 'inactive',
    price: 148000,
    is_auto_price: true,
    offer: 3,
    category_id: 'leaf',
    content_ids: ['cover0', 'back'],
    description,
  })
})
test('create with prefill, hierarchy, publisher, manual pricing, formatted HTML and verified multipart crop retry', async ({
  page,
}) => {
  const state = await setup(page)
  state.failUpload = true
  await page.goto('/product/new?categoryId=root&categoryName=Literature')
  await expect(button(page, 'Category')).toContainText('Literature')
  await button(page, 'Save').click()
  await expect(page.getByText('Enter at least three characters.')).toBeVisible()
  await page.locator('#title').fill('New book')
  await page.locator('#author_name').fill('Book author')
  await page.locator('#publish_date').fill('۱۴۰۳')
  await button(page, 'Publisher').click()
  await page.getByRole('dialog').getByRole('combobox').fill('سپید')
  await page.getByRole('option', { name: publisher.name }).click()
  await button(page, 'Category').click()
  await button(page, 'Browse ادبیات').click()
  await button(page, 'داستان').click()
  await page.locator('#mode').selectOption('false')
  await page.locator('#price').fill('۳۰۰۰')
  await button(page, 'Pricing').click()
  await page.getByRole('option', { name: /Royal/ }).click()
  await page.locator('.tiptap').click()
  await button(page, 'Bold').click()
  await page.keyboard.type('New story')
  const source = await image(page)
  await page
    .locator('input[type=file]')
    .setInputFiles([source, { ...source, name: 'alternate.png' }])
  await button(page, '1:1').click()
  await expect(page.getByText('800 × 800')).toBeVisible()
  await button(page, 'Upload crop').click()
  await expect(button(page, 'Save')).toBeDisabled()
  await button(page, 'Try again').click()
  await button(page, 'Upload original').click()
  await expect(button(page, 'Save')).toBeEnabled()
  expect(state.images).toHaveLength(3)
  expect(state.images[0]!.equals(state.images[1]!)).toBe(true)
  expect(state.images[2]!.equals(source.buffer)).toBe(true)
  expect(
    await page.evaluate(async (base64) => {
      const blob = await (await fetch('data:image/png;base64,' + base64)).blob()
      const bitmap = await createImageBitmap(blob)
      const canvas = document.createElement('canvas')
      canvas.width = 800
      canvas.height = 800
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      return [
        bitmap.width,
        bitmap.height,
        ...ctx.getImageData(0, 0, 1, 1).data,
        ...ctx.getImageData(799, 799, 1, 1).data,
      ]
    }, state.images[0]!.toString('base64')),
  ).toEqual([800, 800, 0, 128, 128, 255, 0, 0, 0, 0])
  await button(page, 'Save').click()
  await expect(page).toHaveURL(/product\/info\/1/)
  expect(state.writes).toEqual([
    {
      title: 'New book',
      author_name: 'Book author',
      language: 'EN',
      publish_date: '1403',
      offer: 0,
      price: '3000',
      amount: 1,
      paper_count: 1,
      category_id: 'leaf',
      pricing_id: 'rate',
      publisher_id: 'press',
      is_auto_price: false,
      content_ids: ['new2', 'new3'],
      description: expect.stringContaining('<strong>New story</strong>'),
    },
  ])
})
test('free crop, reset, cancel, replacement and removal only change product relationships', async ({
  page,
}) => {
  const state = await setup(page)
  await page.goto('/product/edit/1')
  const file = await image(page)
  const picker = page.waitForEvent('filechooser')
  await button(page, 'Replace image 1').click()
  await (await picker).setFiles(file)
  const source = page.getByAltText('Source image')
  await expect(button(page, 'Upload original')).toBeEnabled()
  const box = (await source.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.8, {
    steps: 5,
  })
  await page.mouse.up()
  await expect(button(page, 'Upload crop')).toBeEnabled()
  await button(page, 'Reset').click()
  await expect(button(page, 'Upload crop')).toBeDisabled()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  expect(state.images).toHaveLength(0)
  const second = page.waitForEvent('filechooser')
  await button(page, 'Replace image 1').click()
  await (await second).setFiles(file)
  await button(page, 'Upload original').click()
  await button(page, 'Remove image 2').click()
  await button(page, 'Save').click()
  await expect
    .poll(() => state.writes[0])
    .toMatchObject({ content_ids: ['new1'] })
})
for (const [locale, theme, width] of [
  ['fa', 'light', 1440],
  ['en', 'dark', 1440],
  ['fa', 'dark', 375],
  ['en', 'light', 375],
] as const) {
  test(
    'product layouts ' + locale + ' ' + theme + ' ' + width,
    async ({ page }) => {
      test.setTimeout(60000)
      await setup(page, locale, theme)
      await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 })
      const shot = async (name: string) => {
        await page.evaluate(() => document.fonts.ready)
        await expect(page.locator('html')).toHaveAttribute(
          'dir',
          locale === 'fa' ? 'rtl' : 'ltr',
        )
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width)
        const path = `screenshots/product-${name}-${locale}-${theme}-${width}.png`
        const capture = process.env.CAPTURE_PRODUCTS
        if (capture && (capture !== 'missing' || !existsSync(path)))
          await page.screenshot({
            path,
            fullPage: !['crop', 'editor'].includes(name),
            animations: 'disabled',
          })
      }
      await page.goto('/product')
      await expect(page.getByRole('table')).toBeVisible()
      await expect(page.locator('table img')).toHaveCount(6)
      await page
        .locator('table img')
        .evaluateAll((imgs) =>
          Promise.all(imgs.map((img) => (img as HTMLImageElement).decode())),
        )
      expect(
        await page.evaluate(() =>
          performance
            .getEntriesByType('resource')
            .some((r) => /rich-text-editor|image-cropper/.test(r.name)),
        ),
      ).toBe(false)
      await shot('list')
      await page.goto('/product/new')
      await expect(page.locator('.tiptap')).toBeVisible()
      await shot('create')
      await page.goto('/product/info/1')
      await expect(page.locator('.book-prose strong')).toBeVisible()
      await page
        .locator('main img')
        .first()
        .evaluate((img) => (img as HTMLImageElement).decode())
      await shot('detail')
      await page.goto('/product/edit/1')
      await expect(page.locator('.tiptap strong')).toBeVisible()
      await shot('edit')
      await page
        .locator('.tiptap')
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await shot('editor')
      const svg = cover(0)
      const data = await page.evaluate(async (svg) => {
        const img = new Image()
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = 360
        canvas.height = 540
        canvas.getContext('2d')!.drawImage(img, 0, 0)
        return canvas.toDataURL().split(',')[1]!
      }, svg)
      await page.locator('input[type=file]').setInputFiles({
        name: 'cover.png',
        mimeType: 'image/png',
        buffer: Buffer.from(data, 'base64'),
      })
      await button(page, '3:4').click()
      await expect(page.locator('canvas')).toBeVisible()
      await shot('crop')
    },
  )
}

test('editing HTML retains links and merged cells, rejects unsafe URLs and saves explicit direction and alignment', async ({
  page,
}) => {
  const state = await setup(page)
  await page.route('https://api.mahdibookshop.com/product/admin/1', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          json: {
            data: {
              ...books[0],
              description:
                description +
                '<figure class="table"><table><tbody><tr><td colspan="2">Merged</td></tr><tr><td>A</td><td>B</td></tr></tbody></table></figure><p onclick="alert(1)">Final line</p>',
            },
          },
        })
      : route.fallback(),
  )
  await page.goto('/product/edit/1')
  await page.locator('.tiptap').getByText('Final line').click()
  await button(page, 'Right to left').click()
  await button(page, 'Center').click()
  await page.keyboard.press('End')
  await button(page, 'Link address').click()
  const link = page.getByRole('dialog').getByRole('textbox')
  await link.fill('javascript:alert(1)')
  await expect(button(page, 'Confirm')).toBeDisabled()
  await link.fill('https://example.org/new')
  await button(page, 'Confirm').click()
  await expect(
    page.locator('.tiptap a[href="https://example.org/new"]'),
  ).toBeVisible()
  await page.locator('#mode').selectOption('false')
  await page.locator('#price').fill('۱۲۳۴۵')
  await button(page, 'Save').click()
  await expect.poll(() => state.writes.length).toBe(1)
  const payload = state.writes[0] as { description: string }
  expect(payload).toMatchObject({
    price: 12345,
    status: 'inactive',
    is_auto_price: false,
  })
  expect(payload.description).toMatch(
    /<p[^>]*dir="rtl"[^>]*text-align: center[^>]*>Final line|<p[^>]*text-align: center[^>]*dir="rtl"[^>]*>Final line/,
  )
  expect(payload.description).toContain('href="https://example.org/books"')
  expect(payload.description).toContain('href="https://example.org/new"')
  expect(payload.description).toContain('colspan="2"')
  expect(payload.description).not.toMatch(/onclick|javascript:/)
})
test('invalid images stay local and discarding a draft cancels navigation protection', async ({
  page,
}) => {
  const state = await setup(page)
  await page.goto('/product/new')
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<svg></svg>'),
  })
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await expect(button(page, 'Upload original')).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.locator('#title').fill('Unsaved product')
  await button(page, 'Cancel').click()
  await button(page, 'Discard').click()
  await expect(page).toHaveURL(/\/product$/)
  expect(state.writes).toEqual([])
  expect(state.images).toEqual([])
})

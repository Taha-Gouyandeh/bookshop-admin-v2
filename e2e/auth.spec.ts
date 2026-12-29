import { expect, test, identity, svg } from './fixture'

test('protected deep link, password login, identity, reload, public-only route and logout', async ({
  page,
  calls,
}) => {
  await page.goto('/product/edit/123?current_page=2')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.locator('aside nav')).toHaveCount(0)
  await page.getByRole('button', { name: 'English' }).click()
  await page.locator('#phone').fill('۰۹۱۲۳۴۵۶۷۸۹')
  await page.locator('#password').fill('example123')
  const request = page.waitForRequest('**/admin/login')
  await page.getByRole('button', { name: 'Sign in' }).click()
  const login = await request
  expect(login.postDataJSON()).toEqual({
    phone: '09123456789',
    password: 'example123',
  })
  expect(login.headers().authorization).toBeUndefined()
  await expect(page).toHaveURL(/product\/edit\/123\?current_page=2$/)
  await expect(page.getByText('Test Admin')).toBeVisible()
  const storage = await page.evaluate(() => [
    JSON.stringify(sessionStorage),
    JSON.stringify(localStorage),
  ])
  expect(storage[0]).not.toContain('example123')
  expect(storage[1]).not.toContain('test-access')
  await page.reload()
  await expect(page.getByText('Test Admin')).toBeVisible()
  expect(calls.filter((path) => path.startsWith('/admin/'))).toEqual([
    '/admin/login',
    '/admin/refreshToken',
  ])
  await page.goto('/login')
  await expect(page).toHaveURL(/\/$/)
  await page.getByRole('button', { name: 'Administrator profile' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(
    await page.evaluate(() => sessionStorage.getItem('bookshop.session')),
  ).toBeNull()
  await expect(
    page.getByRole('heading', { name: 'Administrator sign-in' }),
  ).toBeVisible()
})

test('validation, failed login and network failure never refresh', async ({
  page,
}) => {
  let count = 0
  await page.route('**/admin/login', async (route) => {
    count++
    if (count === 1)
      return route.fulfill({
        status: 401,
        json: { message: 'untrusted detail' },
      })
    return route.abort()
  })
  await page.goto('/login')
  await page.getByRole('button', { name: 'English' }).click()
  const button = page.getByRole('button', { name: 'Sign in' })
  await button.click()
  await expect(page.getByRole('alert')).toContainText('11-digit')
  await page.locator('#phone').fill('09123456789')
  await page.locator('#password').fill('example123')
  await button.click()
  await expect(page.getByRole('alert')).toContainText('Check your mobile')
  await button.click()
  await expect(page.getByRole('alert')).toContainText('Could not connect')
  expect(count).toBe(2)
  await expect(page).toHaveURL(/\/login$/)
})

test('CAPTCHA image isolation, fresh challenges, OTP resend and verification', async ({
  page,
}) => {
  let challenges = 0
  const sends: unknown[] = []
  await page.route('**/captcha', (route) =>
    route.fulfill({
      json: {
        data: {
          id: String(++challenges),
          captcha: svg.replace('<svg ', '<svg onload="window.executed=true" '),
        },
      },
    }),
  )
  await page.route('**/otp/send', (route) => {
    sends.push(route.request().postDataJSON())
    return route.fulfill({
      json: { data: {} },
      headers: {
        'retry-after': '2',
        'access-control-expose-headers': 'Retry-After',
      },
    })
  })
  await page.goto('/login')
  await page.getByRole('button', { name: 'English' }).click()
  await page.getByRole('tab').last().click()
  const image = page.getByRole('img', { name: 'Security code' })
  await expect(image).toHaveAttribute('src', /^data:image\/svg/)
  expect(await page.evaluate(() => Reflect.has(window, 'executed'))).toBe(false)
  await page.locator('#phone').fill('09123456789')
  await page.locator('#captcha').fill('0000')
  await page.getByRole('button', { name: 'Refresh security code' }).click()
  await expect(page.locator('#captcha')).toHaveValue('')
  for (const id of ['2', '3']) {
    await expect(image).toBeVisible()
    await page.locator('#captcha').fill('۱۲۳۴')
    await page.getByRole('button', { name: 'Send code' }).click()
    await expect(page.locator('#otp')).toBeVisible()
    expect(sends.at(-1)).toEqual({
      phone: '09123456789',
      captcha_id: id,
      captcha_text: '1234',
    })
    if (id === '2') {
      await expect(
        page.getByRole('button', { name: /Resend in/ }),
      ).toBeDisabled()
      await page.getByRole('button', { name: 'Resend code' }).click()
    }
  }
  const verification = page.waitForRequest('**/admin/login-otp')
  await page.locator('#otp').fill('۰۱۲۳۴۵')
  await page.getByRole('button', { name: 'Sign in' }).click()
  expect((await verification).postDataJSON()).toEqual({
    phone: '09123456789',
    password: '012345',
  })
  await expect(page.getByText('Test Admin')).toBeVisible()
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain('012345')
})
test('restoration stays gated until connectivity returns', async ({ page }) => {
  await page.addInitScript(
    (data) => sessionStorage.setItem('bookshop.session', JSON.stringify(data)),
    identity,
  )
  await page.route('**/admin/refreshToken', (route) => route.abort(), {
    times: 1,
  })
  await page.goto('/')
  await expect(page.locator('aside nav')).toHaveCount(0)
  await page.getByRole('button', { name: 'تلاش دوباره' }).click()
  await expect(page.getByText('Test Admin')).toBeVisible()
})
test('pending password submission blocks duplicates and invalid sessions stay signed out', async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem('bookshop.session', '{malformed'),
  )
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let attempts = 0
  await page.route('**/admin/login', async (route) => {
    attempts++
    await gate
    await route.fulfill({ json: { data: { id: '1' } } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'English' }).click()
  await page.locator('#phone').fill('09123456789')
  await page.locator('#password').fill('example123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('button', { name: 'Loading' })).toBeDisabled()
  await page.locator('#password').press('Enter')
  release()
  await expect(page.getByRole('alert')).toContainText('Unexpected response')
  expect(attempts).toBe(1)
  expect(
    await page.evaluate(() => sessionStorage.getItem('bookshop.session')),
  ).toBeNull()
})

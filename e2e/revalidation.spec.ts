import { createServer } from 'node:http'
import { test, expect } from '@playwright/test'
import type { AxiosStatic } from 'axios'

// Playwright routing disables the browser HTTP cache. Use a real loopback
// responder and change only the XHR destination, leaving Chrome in charge.
test('renders a fresh page and the same page after ETag revalidation', async ({
  page,
  baseURL,
}) => {
  const statuses: number[] = []
  const etag = '"publisher-v1"'
  const body = {
    data: [{ id: 'p', name: 'River Press', created_at: null }],
    current_page: '1',
    per_page: '10',
    total: '1',
  }
  const server = createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', baseURL!)
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end()
      return
    }
    res.setHeader('Content-Type', 'application/json')
    if (req.url === '/admin/refreshToken') {
      res.end(
        JSON.stringify({ data: { id: 'test', accessToken: 'test-only' } }),
      )
      return
    }
    if (!req.url?.startsWith('/publisher?')) {
      res.writeHead(404).end()
      return
    }
    res.setHeader('ETag', etag)
    res.setHeader('Cache-Control', 'private, no-cache')
    const status = req.headers['if-none-match'] === etag ? 304 : 200
    statuses.push(status)
    res.writeHead(status).end(status === 200 ? JSON.stringify(body) : undefined)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const address = server.address()
    if (!address || typeof address === 'string')
      throw Error('Missing fixture address')
    const origin = 'http://127.0.0.1:' + address.port
    await page.addInitScript((origin) => {
      sessionStorage.setItem(
        'bookshop.session',
        JSON.stringify({
          id: 'test',
          accessToken: 'test-only',
          refreshToken: 'test-only',
        }),
      )
      localStorage.setItem(
        'bookshop.preferences',
        JSON.stringify({ state: { locale: 'en' }, version: 0 }),
      )
      XMLHttpRequest.prototype.open = new Proxy(XMLHttpRequest.prototype.open, {
        apply(target, self, args) {
          const url = new URL(args[1], location.href)
          args[1] = origin + url.pathname + url.search
          return Reflect.apply(target, self, args)
        },
      })
    }, origin)
    await page.goto('/publisher')
    await expect.poll(() => statuses.length).toBe(1)
    const first = await page
      .locator('main table, main [role=alert]')
      .first()
      .innerText()
    await page.addScriptTag({ path: 'node_modules/axios/dist/axios.min.js' })
    const result = await page.evaluate(async () => {
      const axios = (window as Window & { axios?: AxiosStatic }).axios!
      const response = await axios.get('/publisher?page=1&per_page=10', {
        headers: { Authorization: 'Bearer test-only' },
      })
      return { status: response.status, body: response.data }
    })
    expect(result).toEqual({ status: 200, body })
    await page.reload()
    await expect.poll(() => statuses.length).toBe(3)
    expect(statuses).toEqual([200, 304, 304])
    await expect(page.getByRole('table')).toContainText('River Press')
    expect(first).toContain('River Press')
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

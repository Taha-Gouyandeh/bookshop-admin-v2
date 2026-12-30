import { render, screen, act, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import '@/app/i18n'
import { Component as PublisherPage } from '@/features/publishers/route'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { categories } from '@/features/categories/api'
import { publishers } from '@/features/publishers/api'
import { products } from '@/features/products/api'
import { pricing } from '@/features/pricing/api'
import { logout, useAuth } from '@/features/auth/session'
import { queryClient } from './query'
import { transport } from './transport'
import { pageSchema, recordId } from './catalog'

const adapter = transport.defaults.adapter
const params = { page: 1, per_page: 10, name: '' }
const page = { current_page: '1', per_page: '10', total: '1' }
const row = { id: 'p', name: 'River Press', created_at: null, extra: 'ignored' }
beforeEach(() => {
  useAuth.setState({
    phase: 'authenticated',
    session: {
      id: 'test',
      accessToken: 'test-only',
      refreshToken: 'test-only',
      role: [],
      permission_list: [],
    },
  })
})
afterEach(() => {
  logout()
  transport.defaults.adapter = adapter!
})
function respond(body: unknown) {
  transport.defaults.adapter = async (config) => ({
    config,
    status: 200,
    statusText: 'OK',
    headers: { etag: '"v1"', 'content-type': 'application/json' },
    data: JSON.stringify(body),
  })
}
it.each([
  ['publisher', publishers.list, row],
  ['category', categories.list, { ...row, status: 'active', parent: null }],
  [
    'product',
    products.list,
    {
      id: 'p',
      publisher: null,
      pricing: null,
      category: null,
      content: null,
      description: null,
      extra: 'ignored',
    },
  ],
] as const)(
  'passes complete %s pages through Axios, validation and Query on repeated reads',
  async (key, list, item) => {
    respond({ ...page, data: [item], extra: true })
    for (let i = 0; i < 2; i++) {
      const result = await queryClient.fetchQuery({
        queryKey: [key],
        queryFn: async ({ signal }) => await list(params, signal),
      })
      expect(result).toMatchObject({
        current_page: 1,
        per_page: 10,
        total: 1,
        data: [{ id: 'p' }],
      })
    }
  },
)
it('keeps strict page bounds and rejects malformed rows', () => {
  const schema = pageSchema(z.object({ id: recordId }))
  const valid = { current_page: 1, per_page: 10, total: 0, data: [] }
  expect(schema.parse(valid)).toEqual(valid)
  for (const bad of [
    { current_page: null },
    { per_page: false },
    { per_page: 0 },
    { total: '-1' },
    { total: '' },
    { total: '2.5' },
    { total: '1e2' },
    { total: '9007199254740993' },
    { data: null },
    { data: [{ id: null }] },
  ]) {
    expect(schema.safeParse({ ...valid, ...bad }).success).toBe(false)
  }
})
it('keeps non-paginated pricing and raw category responses distinct', async () => {
  const signal = new AbortController().signal
  respond({
    data: [
      {
        id: 'r',
        size: 'Royal',
        price: '100',
        bookbinding_price: 200,
        is_multi_color: false,
        created_at: null,
        extra: 1,
      },
    ],
  })
  expect(await pricing.list(signal)).toMatchObject([
    { price: '100', bookbinding_price: 200 },
  ])
  respond({ ...row, status: 'active', children: null, parent: null })
  expect(await categories.branch('p', '', signal)).toMatchObject({
    id: 'p',
    parent: null,
  })
})
it('reports the rejected path without logging private response fields or caching invalid data', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    respond({
      ...page,
      data: [{ id: 'p', name: null, extra: 'private-marker' }],
    })
    await expect(
      queryClient.fetchQuery({
        queryKey: ['invalid'],
        queryFn: ({ signal }) => publishers.list(params, signal),
      }),
    ).rejects.toMatchObject({ kind: 'invalidResponse' })
    expect(warn).toHaveBeenCalledWith('Invalid catalog response', [
      { field: 'data.0.name', code: 'invalid_type' },
    ])
    expect(queryClient.getQueryData(['invalid'])).toBeUndefined()
  } finally {
    warn.mockRestore()
  }
})
it('renders a fresh page and a revalidated representation after Axios JSON transformation', async () => {
  const observed: unknown[] = []
  const interceptor = transport.interceptors.response.use((response) => {
    observed.push({ status: response.status, body: response.data })
    return response
  })
  try {
    const first = { ...page, total: 1, data: [row] }
    respond(first)
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/publisher']}>
          <PublisherPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText(row.name)).toBeTruthy()
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ['publisher'] })
    })
    expect(observed).toEqual([
      { status: 200, body: first },
      { status: 200, body: first },
    ])
    expect(screen.getByText(row.name)).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  } finally {
    transport.interceptors.response.eject(interceptor)
    cleanup()
  }
})

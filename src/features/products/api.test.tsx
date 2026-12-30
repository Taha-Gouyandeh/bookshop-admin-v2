import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Routes, Route } from 'react-router'
import { api } from '@/shared/api/client'
import { formatPrice } from '@/shared/lib/numbers'
import i18n from '@/app/i18n'
import { products } from './api'
import { initialDraft, draftSchema } from './draft'
import { Component as List } from './list'
import { Component as Detail } from './detail'

// Synthetic records retain the response types without storing catalog content.
const created_at = '2026-01-01T10:00:00.000Z'
const book = {
  id: '42',
  title: 'Example book',
  description: '<p>Example</p>',
  language: 'EN',
  publish_date: '2023',
  author_name: 'Example author',
  is_auto_price: true,
  status: 'active',
  created_at,
  paper_count: 825,
  price: '2478000',
  offer: 0,
  amount: 1,
  category: [
    { id: '2', name: 'Science', status: 'active', created_at },
    { id: '1', name: 'Books', status: 'active', created_at },
  ],
  content: [{ id: 'test-cover', path: 'uploads/example.png', created_at }],
  publisher: { id: '3', name: 'Example press', created_at },
  pricing: {
    id: '4',
    size: 'B5',
    price: 2700,
    bookbinding_price: 250000,
    is_multi_color: false,
    created_at,
  },
}
const page = {
  total: 1454,
  current_page: '1',
  per_page: 10,
  data: [
    book,
    {
      ...book,
      id: '43',
      title: 'Second book',
      status: 'inactive',
      price: '1084000',
    },
  ],
}
const signal = new AbortController().signal
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('reads product price strings alongside numeric pricing and mixed pagination', async () => {
  vi.spyOn(api, 'get').mockResolvedValue(page)
  const result = await products.list(
    { page: 1, per_page: 10, name: '' },
    signal,
  )
  expect(result).toMatchObject({
    total: 1454,
    current_page: 1,
    per_page: 10,
    data: [
      { price: '2478000', pricing: { price: 2700, bookbinding_price: 250000 } },
      { price: '1084000', status: 'inactive' },
    ],
  })
})
it('hydrates a detail price without altering the automatic edit payload', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({ data: book })
  const product = await products.detail(book.id, signal)
  expect(product.price).toBe(book.price)
  const draft = initialDraft(product, new URLSearchParams())
  expect(draft.price).toBe(book.price)
  expect(draftSchema.parse(draft)).toMatchObject({
    price: 2478000,
    is_auto_price: true,
    publish_date: '2023',
    offer: 0,
    amount: 1,
    paper_count: 825,
  })
})
it.each([0, 2478000, '0', '9007199254740993', null, undefined])(
  'preserves supported price %s with empty or nullable relationships',
  async (price) => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        id: book.id,
        price,
        content: [],
        category: [],
        pricing: null,
        publisher: null,
      },
    })
    expect((await products.detail(book.id, signal)).price).toBe(price)
  },
)
it.each(['', '12.5', '2e6', '1,000', '-1', false, {}])(
  'rejects malformed price %j',
  async (price) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(api, 'get').mockResolvedValue({ data: { ...book, price } })
    await expect(products.detail(book.id, signal)).rejects.toMatchObject({
      kind: 'invalidResponse',
    })
    expect(warn).toHaveBeenCalledWith('Invalid catalog response', [
      expect.objectContaining({ field: 'data.price' }),
    ])
  },
)
it.each(['/product', '/product/info/42'])(
  'renders a digit-string price at %s',
  async (path) => {
    vi.spyOn(api, 'get').mockResolvedValue(
      path === '/product' ? page : { data: book },
    )
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/product" element={<List />} />
            <Route path="/product/info/:id" element={<Detail />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(
      await screen.findByText(formatPrice(book.price, i18n.language)),
    ).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  },
)

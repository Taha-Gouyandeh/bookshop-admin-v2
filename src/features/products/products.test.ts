import { it, expect } from 'vitest'
import { cleanHtml, safeLink } from '@/shared/lib/html'
import { draftSchema, initialDraft } from './draft'
import { imageUrl } from './api'
const sample = {
  ...initialDraft(
    undefined,
    new URLSearchParams('categoryId=cat&categoryName=History'),
  ),
  title: 'A book',
  author_name: 'An author',
  publish_date: '۱۴۰۲',
  paper_count: '٢٣',
  amount: '۰',
  publisher: { id: 'pub', label: 'Publisher' },
  pricing_id: 'price',
  content: [{ id: 'one', path: 'uploads/test.png' }],
  description: '<p dir="rtl">سلام</p>',
}
it('serializes automatic pricing and normalized digits without labels', () => {
  expect(draftSchema.parse(sample)).toEqual({
    title: 'A book',
    author_name: 'An author',
    publish_date: '1402',
    paper_count: 23,
    amount: 0,
    language: 'EN',
    offer: 0,
    price: 0,
    is_auto_price: true,
    pricing_id: 'price',
    publisher_id: 'pub',
    category_id: 'cat',
    content_ids: ['one'],
    description: sample.description,
  })
})
it.each(['0', '1', '3', '4', '5'])(
  'preserves placement %s and manual create price type',
  (offer) => {
    expect(
      draftSchema.parse({
        ...sample,
        offer,
        is_auto_price: false,
        price: '۰۱۰۰۰',
      }),
    ).toMatchObject({ offer: +offer, price: '01000' })
  },
)
it.each([
  { price: '999', is_auto_price: false },
  { amount: '1.2' },
  { amount: '-1' },
  { amount: '99999999999999999' },
  { offer: '2' },
  { description: '<p>&nbsp;</p>' },
  { paper_count: '0' },
  { content: [] },
  { pricing_id: '' },
  { language: 'fa' },
])('rejects invalid book data %j', (change) => {
  expect(draftSchema.safeParse({ ...sample, ...change }).success).toBe(false)
})
it('strips active markup, unsafe links, external CSS and events while retaining CKEditor tables and alignment', () => {
  const html = cleanHtml(
    '<script>alert(1)</script><img src=x onerror=alert(1)><p style="background:url(https://example.org);text-align:right" onclick="alert(1)"><a href="jav&#x61;script:alert(1)">text</a></p><figure class="table"><table><tbody><tr><td colspan="2"><a href="/book">Title</a></td></tr></tbody></table></figure>',
  )
  expect(html).not.toMatch(/script|img|alert|onerror|onclick|url\(/)
  expect(html).toContain('text-align: right')
  expect(html).toContain('<td colspan="2"><a href="/book">Title</a>')
})
it('allows safe navigation and keeps cover paths on the API origin', () => {
  for (const bad of [
    'javascript:1',
    'data:text/html,test',
    'file:///etc',
    '//example.org',
  ])
    expect(safeLink(bad)).toBe(false)
  for (const good of [
    'https://example.org',
    'mailto:test@example.org',
    '#chapter',
    '/book',
  ])
    expect(safeLink(good)).toBe(true)
  expect(imageUrl({ id: 'i', path: 'uploads/test.png' })).toMatch(/\/test.png$/)
  expect(
    imageUrl({ id: 'i', path: 'https://other.invalid/image.png' }),
  ).toBeUndefined()
})

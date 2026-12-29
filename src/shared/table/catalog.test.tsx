import { afterEach, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/app/i18n'
import { pageNumbers } from './state'
import { DebouncedSearch } from './search'
import { RemoteCombobox, SearchableCombobox } from '@/shared/ui/combobox'
import { DateDisplay, NameDialog } from '@/shared/ui/admin'
import { rateSchema } from '@/features/pricing/api'
import { formatPrice } from '@/shared/lib/numbers'
import { publisherKeys } from '@/features/publishers/api'
import { categoryKeys } from '@/features/categories/api'
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('bounds pagination and never skips a single page behind an ellipsis', () => {
  expect(pageNumbers(5, 10)).toEqual([1, '…', 4, 5, 6, '…', 10])
  expect(pageNumbers(1, 1)).toEqual([1])
  expect(pageNumbers(4, 5)).toEqual([1, 2, 3, 4, 5])
  expect(pageNumbers(100000, 100000)).toEqual([1, '…', 99999, 100000])
})
it('debounces input and cancels stale edits on external URL changes', () => {
  vi.useFakeTimers()
  const commit = vi.fn()
  const { rerender } = render(
    <DebouncedSearch label="Search" value="" onChange={commit} />,
  )
  const input = screen.getByRole('searchbox')
  fireEvent.change(input, { target: { value: 'a' } })
  fireEvent.change(input, { target: { value: 'ab' } })
  act(() => vi.advanceTimersByTime(349))
  expect(commit).not.toHaveBeenCalled()
  act(() => vi.advanceTimersByTime(1))
  expect(commit).toHaveBeenCalledExactlyOnceWith('ab')
  fireEvent.change(input, { target: { value: 'abc' } })
  rerender(<DebouncedSearch label="Search" value="back" onChange={commit} />)
  act(() => vi.advanceTimersByTime(400))
  expect(commit).toHaveBeenCalledOnce()
  expect(input.getAttribute('value')).toBe('back')
})
it('displays Persian calendar dates while keeping the original timestamp', () => {
  const raw = '2025-03-21T23:59:59Z'
  const { container } = render(<DateDisplay value={raw} />)
  expect(container.querySelector('time')?.dateTime).toBe(raw)
  expect(container.textContent).toContain('۱۴۰۴')
})
it('normalizes digits and preserves amount precision and leading zeros', () => {
  const payload = rateSchema.parse({
    size: 'Sample',
    price: '٠۰۱۲',
    bookbinding_price: '99999999999999999999',
    is_multi_color: false,
  })
  expect(payload.price).toBe('0012')
  expect(formatPrice(payload.bookbinding_price, 'en')).toBe(
    '99,999,999,999,999,999,999',
  )
  expect(formatPrice('1234', 'fa')).toBe('۱٬۲۳۴')
})
it.each(['-15', '1.25', '1,200', '5', '١٢x'])(
  'rejects invalid legacy price %s',
  (value) => {
    expect(rateSchema.shape.price.safeParse(value).success).toBe(false)
  },
)
it('invalidates only matching query families and prevents duplicate writes', async () => {
  const client = new QueryClient()
  const params = { page: 1, per_page: 10, name: '' }
  client.setQueryData(publisherKeys.list(params), [])
  client.setQueryData(categoryKeys.list(params), [])
  const close = vi.fn()
  const write = vi.fn(async () => ({}))
  render(
    <QueryClientProvider client={client}>
      <NameDialog
        title="New"
        label="Name"
        close={close}
        keys={[publisherKeys.lists]}
        write={write}
      />
    </QueryClientProvider>,
  )
  const input = screen.getByRole('textbox')
  fireEvent.change(input, { target: { value: 'Example' } })
  const form = input.closest('form')!
  fireEvent.submit(form)
  fireEvent.submit(form)
  await waitFor(() => expect(close).toHaveBeenCalledOnce())
  expect(write).toHaveBeenCalledOnce()
  expect(client.getQueryState(publisherKeys.list(params))?.isInvalidated).toBe(
    true,
  )
  expect(client.getQueryState(categoryKeys.list(params))?.isInvalidated).toBe(
    false,
  )
  client.clear()
})
it('supports keyboard selection from a complete local collection', () => {
  const onSelect = vi.fn()
  const options = [
    { id: 'a', label: 'One' },
    { id: 'b', label: 'Two' },
  ]
  render(
    <SearchableCombobox
      label="Choose"
      value={null}
      options={options}
      onSelect={onSelect}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Choose' }))
  const input = screen.getByRole('combobox')
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(onSelect).toHaveBeenCalledWith(options[1])
})
it('keeps remote matches even when the displayed label differs from the term', async () => {
  const client = new QueryClient()
  const load = vi.fn(async (term: string) =>
    term ? [{ id: 'a', label: 'Server match' }] : [],
  )
  render(
    <QueryClientProvider client={client}>
      <RemoteCombobox
        label="Choose"
        queryKey={['lookup']}
        value={null}
        load={load}
        onSelect={() => {}}
      />
    </QueryClientProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Choose' }))
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'alias' } })
  expect(
    await screen.findByRole('option', { name: 'Server match' }),
  ).toBeTruthy()
  expect(load.mock.calls.at(-1)?.[0]).toBe('alias')
})

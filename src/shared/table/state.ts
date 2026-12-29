import { useSearchParams } from 'react-router'
import { normalizeDigits } from '@/shared/lib/numbers'
export function pageNumbers(page: number, count: number) {
  const result: (number | '…')[] = []
  for (const value of [...new Set([1, page - 1, page, page + 1, count])]
    .filter((n) => n > 0 && n <= count)
    .sort((a, b) => a - b)) {
    const last = result.at(-1)
    if (typeof last === 'number' && last + 1 < value) {
      result.push(last + 2 === value ? last + 1 : '…')
    }
    result.push(value)
  }
  return result
}
function positive(value: string | null) {
  const digits = normalizeDigits(value ?? '')
  return /^\d+$/.test(digits) && Number.isSafeInteger(+digits) && +digits > 0
    ? +digits
    : 1
}
export function useListState(sizes: readonly number[] = [10, 20, 50]) {
  const [params, setParams] = useSearchParams()
  const page = positive(params.get('current_page'))
  const size = positive(params.get('per_page'))
  const per_page = sizes.includes(size) ? size : (sizes[0] ?? 10)
  const name = params.get('name') ?? ''
  function update(values: Record<string, string>, replace = false) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace, preventScrollReset: true })
  }
  return {
    params: { page, per_page, name },
    sizes,
    setPage: (value: number, replace = false) =>
      update({ current_page: String(value) }, replace),
    setSize: (value: number) =>
      update({ current_page: '1', per_page: String(value) }),
    setName: (value: string) =>
      update({ current_page: '1', name: value }, true),
  }
}
export type ListState = ReturnType<typeof useListState>

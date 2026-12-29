import { z } from 'zod'
import { ApiError, normalizeError } from './transport'

export const recordId = z.string().min(1)
export const timestamp = z.string().nullish()
export type ListParams = { page: number; per_page: number; name: string }
export function pageSchema<T extends z.ZodType>(item: T) {
  return z.object({
    data: z.array(item),
    current_page: z.number().int().positive(),
    per_page: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  })
}
export function decode<T extends z.ZodType>(
  schema: T,
  raw: unknown,
): z.output<T> {
  const result = schema.safeParse(raw)
  if (!result.success) throw new ApiError('invalidResponse')
  return result.data
}
export function pathId(id: string) {
  if (!id || id === '.' || id === '..') throw new ApiError('invalidRequest')
  return encodeURIComponent(id)
}
export function errorKey(
  error: unknown,
  operation: 'read' | 'write' | 'delete' = 'read',
) {
  const { status, kind } = normalizeError(error)
  if (status === 403) return 'denied'
  if (operation === 'delete' && [409, 422].includes(status ?? 0))
    return 'dependency'
  if (status === 409) return 'conflict'
  if (status === 400 || status === 422) return 'rejected'
  if (operation !== 'read' && ['network', 'timeout', 'server'].includes(kind))
    return 'unknownWrite'
  return ['invalidRequest', 'cancelled'].includes(kind) ? 'requestFailed' : kind
}

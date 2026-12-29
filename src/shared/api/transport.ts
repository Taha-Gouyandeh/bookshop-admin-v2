import axios from 'axios'
import { parseEnv } from '@/shared/config/env'

const baseURL = parseEnv(import.meta.env).VITE_API_BASE_URL
export type ErrorKind =
  | 'network'
  | 'timeout'
  | 'cancelled'
  | 'unauthorized'
  | 'forbidden'
  | 'rateLimit'
  | 'invalidResponse'
  | 'invalidRequest'
  | 'server'
  | 'requestFailed'
export class ApiError extends Error {
  constructor(
    readonly kind: ErrorKind,
    readonly status?: number,
    readonly retryAt?: number,
  ) {
    super(kind)
  }
}
export function retryDeadline(value: unknown) {
  if (typeof value !== 'string') return
  const deadline = /^\d+$/.test(value)
    ? Date.now() + Number(value) * 1000
    : Date.parse(value)
  if (Number.isSafeInteger(deadline) && deadline > Date.now()) return deadline
}
export function normalizeError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (axios.isCancel(error)) return new ApiError('cancelled')
  if (!axios.isAxiosError(error)) return new ApiError('requestFailed')
  if (['ECONNABORTED', 'ETIMEDOUT'].includes(error.code ?? ''))
    return new ApiError('timeout')
  const status = error.response?.status
  if (!status) return new ApiError('network')
  const kinds: Record<number, ErrorKind> = {
    401: 'unauthorized',
    403: 'forbidden',
    429: 'rateLimit',
  }
  return new ApiError(
    kinds[status] ?? (status >= 500 ? 'server' : 'requestFailed'),
    status,
    retryDeadline(error.response?.headers['retry-after']),
  )
}

// Keep Axios configs and response bodies out of errors consumed by UI and query caches.
export const transport = axios.create({ baseURL, timeout: 15000 })
transport.interceptors.request.use((config) => {
  const target = new URL(transport.getUri(config), baseURL)
  if (
    target.origin !== new URL(baseURL).origin ||
    target.username ||
    target.password
  )
    throw new ApiError('invalidRequest')
  return config
})
transport.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeError(error)),
)

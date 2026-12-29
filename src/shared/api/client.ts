import type { AxiosProgressEvent } from 'axios'
import {
  useAuth,
  sessionSignal,
  refresh,
  logout,
} from '@/features/auth/session'
import { ApiError, normalizeError, transport } from './transport'

type RequestOptions = {
  onUploadProgress?: (event: AxiosProgressEvent) => void
  signal?: AbortSignal
  params?: Record<string, unknown>
}
type Request<TBody> = RequestOptions & { url: string } & (
    | { method: 'GET' | 'HEAD'; data?: never }
    | { method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; data?: TBody }
  )
function waitForRefresh(pending: Promise<void>, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const abort = () =>
      reject(
        signal.reason instanceof ApiError
          ? signal.reason
          : new ApiError('cancelled'),
      )
    signal.addEventListener('abort', abort, { once: true })
    pending
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort))
    if (signal.aborted) abort()
  })
}
async function request<TResponse, TBody = unknown>(
  options: Request<TBody>,
): Promise<TResponse> {
  const { method, url, params, data } = options
  const scope = sessionSignal()
  const signal = options.signal
    ? AbortSignal.any([scope, options.signal])
    : scope
  for (let attempt = 0; ; attempt++) {
    if (signal.aborted) throw new ApiError('cancelled')
    const session = useAuth.getState().session
    if (!session) throw new ApiError('unauthorized')
    try {
      const response = await transport.request<TResponse>({
        method,
        url,
        params,
        data,
        signal,
        ...(options.onUploadProgress
          ? { onUploadProgress: options.onUploadProgress, timeout: 120000 }
          : {}),
        headers: { Authorization: 'Bearer ' + session.accessToken },
      })
      if (signal.aborted) throw new ApiError('cancelled')
      return response.data
    } catch (error) {
      if (signal.aborted) throw new ApiError('cancelled')
      const failure = normalizeError(error)
      if (failure.status !== 401) throw failure
      const current = useAuth.getState().session === session
      if (attempt !== 0) {
        if (current) logout()
        throw failure
      }
      // Late 401s from an older token reuse the already refreshed session.
      if (current) await waitForRefresh(refresh(session), signal)
      if (method !== 'GET' && method !== 'HEAD') throw failure
    }
  }
}
export const api = {
  request,
  get: <T>(url: string, options: RequestOptions = {}) =>
    request<T>({ ...options, url, method: 'GET' }),
}

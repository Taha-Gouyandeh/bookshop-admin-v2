import { z } from 'zod'
import { ApiError, retryDeadline, transport } from '@/shared/api/transport'
import { sessionSchema, type Session } from './storage'

type Envelope<T> = { data: T }
export type Credentials = { phone: string; password: string }
export type SendCode = {
  phone: string
  captcha_id: string
  captcha_text: string
}
const challenge = z.object({
  id: z.string().min(1),
  captcha: z
    .string()
    .max(512000)
    .regex(/^\s*<svg[\s>]/i),
})
export async function fetchCaptcha(signal: AbortSignal) {
  const { data } = await transport.get<Envelope<unknown>>('captcha', { signal })
  const parsed = challenge.safeParse(data?.data)
  if (!parsed.success) throw new ApiError('invalidResponse')
  // Render as an isolated image, never as inline markup.
  return {
    id: parsed.data.id,
    src:
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(parsed.data.captcha),
  }
}
export async function sendCode(
  { phone, captcha_id, captcha_text }: SendCode,
  signal: AbortSignal,
) {
  const response = await transport.post<Envelope<unknown>>(
    'otp/send',
    { phone, captcha_id, captcha_text },
    { signal },
  )
  return retryDeadline(response.headers['retry-after'])
}
export async function signIn(
  method: 'password' | 'otp',
  { phone, password }: Credentials,
  signal: AbortSignal,
) {
  const { data } = await transport.post<Envelope<unknown>>(
    method === 'password' ? 'admin/login' : 'admin/login-otp',
    { phone, password },
    { signal },
  )
  const result = sessionSchema.safeParse(data?.data)
  if (!result.success) throw new ApiError('invalidResponse')
  return result.data
}
export async function renew(previous: Session, signal: AbortSignal) {
  const { data } = await transport.post<Envelope<unknown>>(
    'admin/refreshToken',
    undefined,
    { headers: { Authorization: 'Bearer ' + previous.refreshToken }, signal },
  )
  const body = data?.data
  if (!body || typeof body !== 'object') throw new ApiError('invalidResponse')
  // Legacy A5 preserves the supplied refresh token. Require a fresh access token.
  const result = sessionSchema.safeParse({
    ...previous,
    accessToken: undefined,
    permission_list: [],
    role: [],
    ...body,
    refreshToken: previous.refreshToken,
  })
  if (!result.success || result.data.id !== previous.id)
    throw new ApiError('invalidResponse')
  return result.data
}

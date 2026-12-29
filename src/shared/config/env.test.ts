import { expect, it } from 'vitest'
import { transport } from '@/shared/api/transport'
import { parseEnv } from '@/shared/config/env'

it('configures Axios from the public environment without making a request', () => {
  expect(transport.defaults.baseURL).toBe(import.meta.env.VITE_API_BASE_URL)
})
it.each([
  undefined,
  'invalid',
  'http://example.org/',
  'https://user@example.org/',
  'https://example.org/api',
])('rejects invalid API configuration %s', (value) => {
  expect(() => parseEnv({ VITE_API_BASE_URL: value })).toThrow()
})

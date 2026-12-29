import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { api } from '@/shared/api/client'
import { transport, retryDeadline } from '@/shared/api/transport'
import { queryClient } from '@/shared/api/query'
import { login, logout, restore, useAuth } from './session'
import { tokenStorage } from './storage'
import { fetchCaptcha, sendCode } from './api'
import { hasPermission, PermissionGuard } from './permissions'
import { safeDestination } from './guards'

const initial = {
  id: '1',
  accessToken: 'old',
  refreshToken: 'original',
  role: [],
  permission_list: ['fixture'],
}
const adapter = transport.defaults.adapter
function respond(
  config: InternalAxiosRequestConfig,
  data: unknown,
  status = 200,
) {
  const response = {
    data: { data },
    status,
    statusText: '',
    headers: {},
    config,
  }
  if (status >= 400)
    throw new AxiosError('http failure', undefined, config, undefined, response)
  return response
}
function gate() {
  let open!: () => void
  const promise = new Promise<void>((resolve) => {
    open = resolve
  })
  return { open, promise }
}
beforeEach(() => {
  useAuth.setState({ phase: 'authenticated', session: initial })
  tokenStorage.write(initial)
})
afterEach(() => {
  cleanup()
  logout()
  transport.defaults.adapter = adapter!
})
it('shares refresh across concurrent reads, reuses the original refresh token and retries once', async () => {
  const auth: string[] = []
  const refreshes = vi.fn()
  transport.defaults.adapter = async (config) => {
    if (config.url === 'admin/refreshToken') {
      refreshes()
      expect(config.data).toBeUndefined()
      expect(config.headers.Authorization).toBe('Bearer original')
      return respond(config, { accessToken: 'fresh', refreshToken: 'ignored' })
    }
    auth.push(String(config.headers.Authorization))
    return respond(
      config,
      'ok',
      config.headers.Authorization === 'Bearer old' ? 401 : 200,
    )
  }
  const results = await Promise.all(
    Array.from({ length: 6 }, () => api.get('/admin')),
  )
  expect(refreshes).toHaveBeenCalledOnce()
  expect(auth.filter((x) => x === 'Bearer fresh')).toHaveLength(6)
  expect(results).toHaveLength(6)
  expect(tokenStorage.read()).toMatchObject({
    accessToken: 'fresh',
    refreshToken: 'original',
  })
})
it('handles delayed 401 responses without starting a second refresh', async () => {
  const delay = gate()
  let count = 0
  transport.defaults.adapter = async (c) => {
    if (c.url === 'admin/refreshToken') {
      count++
      return respond(c, { accessToken: 'fresh' })
    }
    if (c.headers.Authorization === 'Bearer old') {
      if (c.url === '/user') await delay.promise
      return respond(c, null, 401)
    }
    return respond(c, [])
  }
  const late = api.get('/user')
  await api.get('/admin')
  delay.open()
  await late
  expect(count).toBe(1)
})
it('cancels a waiter independently of the shared refresh', async () => {
  const delay = gate(),
    started = gate()
  transport.defaults.adapter = async (c) => {
    if (c.url === 'admin/refreshToken') {
      started.open()
      await delay.promise
      return respond(c, { accessToken: 'fresh' })
    }
    return respond(c, [], c.headers.Authorization === 'Bearer old' ? 401 : 200)
  }
  const caller = new AbortController()
  const cancelled = api.get('/admin', { signal: caller.signal })
  const remaining = api.get('/user')
  await started.promise
  caller.abort()
  await expect(cancelled).rejects.toMatchObject({ kind: 'cancelled' })
  delay.open()
  await expect(remaining).resolves.toEqual({ data: [] })
})
it('stops after the retried read receives another 401', async () => {
  const calls: string[] = []
  transport.defaults.adapter = async (c) => {
    calls.push(c.url!)
    return c.url === 'admin/refreshToken'
      ? respond(c, { accessToken: 'fresh' })
      : respond(c, null, 401)
  }
  await expect(api.get('/admin')).rejects.toMatchObject({ status: 401 })
  expect(calls).toEqual(['/admin', 'admin/refreshToken', '/admin'])
  expect(useAuth.getState().session).toBeNull()
})
it('does not replay a failed mutation', async () => {
  let writes = 0
  transport.defaults.adapter = async (c) => {
    if (c.url === 'admin/refreshToken')
      return respond(c, { accessToken: 'new' })
    writes++
    return respond(c, null, 401)
  }
  await expect(
    api.request({ method: 'PATCH', url: '/admin/change-status/1' }),
  ).rejects.toMatchObject({ status: 401 })
  expect(writes).toBe(1)
})
it('does not refresh forbidden requests or rejected public logins', async () => {
  const calls: string[] = []
  transport.defaults.adapter = async (c) => {
    calls.push(c.url!)
    if (c.url === 'admin/login') expect(c.headers.Authorization).toBeUndefined()
    return respond(c, null, c.url === 'admin/login' ? 401 : 403)
  }
  await expect(api.get('/admin')).rejects.toMatchObject({ kind: 'forbidden' })
  await expect(
    login(
      'password',
      { phone: '', password: '' },
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ kind: 'unauthorized' })
  expect(calls).toEqual(['/admin', 'admin/login'])
  expect(useAuth.getState().session).toBe(initial)
})
it('rejects external destinations before sending bearer credentials', async () => {
  const send = vi.fn()
  transport.defaults.adapter = send
  await expect(api.get('https://example.org/admin')).rejects.toMatchObject({
    kind: 'invalidRequest',
  })
  expect(send).not.toHaveBeenCalled()
})
it('expires all waiters and clears private query data after rejected refresh', async () => {
  queryClient.setQueryData(['private'], { id: 1 })
  transport.defaults.adapter = async (c) => respond(c, null, 401)
  const settled = await Promise.allSettled([
    api.get('/admin'),
    api.get('/user'),
  ])
  expect(
    settled.every(
      (x) => x.status === 'rejected' && x.reason.kind === 'unauthorized',
    ),
  ).toBe(true)
  expect(tokenStorage.read()).toBeNull()
  expect(queryClient.getQueryData(['private'])).toBeUndefined()
  expect(useAuth.getState().phase).toBe('anonymous')
})
it.each(['ERR_NETWORK', 'ETIMEDOUT'])(
  'keeps session on temporary refresh error %s',
  async (code) => {
    transport.defaults.adapter = async (c) => {
      if (c.url === 'admin/refreshToken')
        throw new AxiosError('hidden', code, c)
      return respond(c, null, 401)
    }
    const error = await api.get('/admin').catch((e) => e)
    expect(error).toMatchObject({
      kind: code === 'ERR_NETWORK' ? 'network' : 'timeout',
    })
    expect(error).not.toHaveProperty('config')
    expect(useAuth.getState().session).toBe(initial)
  },
)
it.each([false, true])(
  'invalidates an in-flight refresh at logout or account change (switch=%s)',
  async (switchAccount) => {
    const delay = gate(),
      started = gate()
    transport.defaults.adapter = async (c) => {
      if (c.url === 'admin/login') return respond(c, { ...initial, id: '2' })
      if (c.url === 'admin/refreshToken') {
        started.open()
        await delay.promise
        return respond(c, { accessToken: 'late' })
      }
      return respond(c, null, 401)
    }
    const pending = expect(api.get('/admin')).rejects.toMatchObject({
      kind: 'cancelled',
    })
    await started.promise
    if (switchAccount)
      await login(
        'password',
        { phone: '', password: '' },
        new AbortController().signal,
      )
    else logout()
    delay.open()
    await pending
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(useAuth.getState().session?.id).toBe(switchAccount ? '2' : undefined)
    expect(tokenStorage.read()?.id).toBe(switchAccount ? '2' : undefined)
  },
)
it('validates restoration, drops unknown fields and preserves preferences at logout', async () => {
  localStorage.setItem('bookshop.preferences', 'preserved')
  useAuth.setState({ phase: 'initializing', session: null })
  transport.defaults.adapter = async (c) =>
    respond(c, { accessToken: 'new', password: 'discard', otp: 'discard' })
  await restore()
  expect(tokenStorage.read()?.accessToken).toBe('new')
  expect(JSON.stringify(sessionStorage)).not.toContain('discard')
  logout()
  expect(localStorage.getItem('bookshop.preferences')).toBe('preserved')
  localStorage.removeItem('bookshop.preferences')
})
it.each(['bad JSON', 'null', '{}', '{"accessToken":"x"}'])(
  'rejects invalid stored data %s',
  async (value) => {
    sessionStorage.setItem('bookshop.session', value)
    useAuth.setState({ phase: 'initializing', session: null })
    await restore()
    expect(useAuth.getState().phase).toBe('anonymous')
    expect(sessionStorage.getItem('bookshop.session')).toBeNull()
  },
)
it('requires explicit exact permission membership', () => {
  expect(hasPermission(undefined, 'fixture')).toBe(false)
  expect(hasPermission(initial.permission_list, 'Fixture')).toBe(false)
  render(
    <>
      <PermissionGuard permission="fixture">allowed</PermissionGuard>
      <PermissionGuard permission="unknown">hidden</PermissionGuard>
    </>,
  )
  expect(screen.getByText('allowed')).toBeTruthy()
  expect(screen.queryByText('hidden')).toBeNull()
})
it('rejects non-image CAPTCHA and leaves missing resend timing unspecified', async () => {
  transport.defaults.adapter = async (c) =>
    respond(c, { id: '1', captcha: '<script>invalid</script>' })
  const { signal } = new AbortController()
  await expect(fetchCaptcha(signal)).rejects.toMatchObject({
    kind: 'invalidResponse',
  })
  expect(
    await sendCode({ phone: '', captcha_id: '', captcha_text: '' }, signal),
  ).toBeUndefined()
  expect(retryDeadline('60')).toBeGreaterThan(Date.now())
})
it('preserves known internal destinations only', () => {
  for (const bad of [
    '//example.com',
    '/\\example.com',
    'https://example.com',
    '/login',
    '/roles/%2fexample',
    '/unknown',
    '/a/..//example.com',
  ])
    expect(safeDestination(bad)).toBe('/')
  expect(safeDestination('/category/children/1?q=a#x')).toBe(
    '/category/children/1?q=a#x',
  )
})
it('rejects a refresh response for another identity', async () => {
  useAuth.setState({ phase: 'initializing', session: null })
  transport.defaults.adapter = async (c) =>
    respond(c, { accessToken: 'different', id: '2' })
  await restore()
  expect(useAuth.getState().phase).toBe('anonymous')
  expect(tokenStorage.read()).toBeNull()
})
it('fails closed on missing permission lists at restoration', async () => {
  useAuth.setState({ phase: 'initializing', session: null })
  transport.defaults.adapter = async (c) => respond(c, { accessToken: 'new' })
  await restore()
  expect(useAuth.getState().session?.permission_list).toEqual([])
})

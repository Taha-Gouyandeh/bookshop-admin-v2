import { create } from 'zustand'
import { queryClient } from '@/shared/api/query'
import { ApiError, normalizeError } from '@/shared/api/transport'
import { tokenStorage, type Session } from './storage'
import { renew, signIn, type Credentials } from './api'

type AuthState = {
  phase: 'initializing' | 'unavailable' | 'anonymous' | 'authenticated'
  session: Session | null
}
export const useAuth = create<AuthState>(() => ({
  phase: 'initializing',
  session: null,
}))
let scope = new AbortController()
let flight: Promise<void> | undefined
export function sessionSignal() {
  return scope.signal
}

function invalidate(reason = new ApiError('cancelled')) {
  const old = scope
  scope = new AbortController()
  flight = undefined
  old.abort(reason)
  queryClient.clear()
  tokenStorage.clear()
}
export function logout() {
  endSession()
}
function endSession(reason?: ApiError) {
  invalidate(reason)
  useAuth.setState({ phase: 'anonymous', session: null })
}
function commit(session: Session) {
  tokenStorage.write(session)
  useAuth.setState({ phase: 'authenticated', session })
}
export async function login(
  method: 'password' | 'otp',
  credentials: Credentials,
  caller: AbortSignal,
) {
  const signal = AbortSignal.any([caller, scope.signal])
  const session = await signIn(method, credentials, signal)
  if (signal.aborted) throw new ApiError('cancelled')
  invalidate()
  commit(session)
}

// A new session gets a new signal. An old flight cannot clear a newer one.
export function refresh(previous: Session) {
  if (flight) return flight
  const signal = scope.signal
  const pending = renew(previous, signal)
    .then((session) => {
      if (signal.aborted) throw new ApiError('cancelled')
      commit(session)
    })
    .catch((error) => {
      const failure = normalizeError(error)
      if (
        !signal.aborted &&
        ['unauthorized', 'forbidden', 'invalidResponse'].includes(failure.kind)
      )
        endSession(failure)
      throw failure
    })
    .finally(() => {
      if (flight === pending) flight = undefined
    })
  flight = pending
  return pending
}
export async function restore() {
  const { phase } = useAuth.getState()
  if (phase === 'authenticated' || phase === 'anonymous') return
  const stored = tokenStorage.read()
  if (!stored) {
    logout()
    return
  }
  const signal = scope.signal
  useAuth.setState({ phase: 'initializing' })
  try {
    await refresh(stored)
  } catch {
    if (!signal.aborted) useAuth.setState({ phase: 'unavailable' })
  }
}

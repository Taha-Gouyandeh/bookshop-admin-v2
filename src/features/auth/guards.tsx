import { Navigate, Outlet, useLocation, matchPath } from 'react-router'
import { useTranslation } from 'react-i18next'
import { dashboard, details, sections } from '@/app/navigation'
import { Button } from '@/shared/ui/button'
import { Loading, EmptyState } from '@/shared/ui/elements'
import { logout, restore, useAuth } from './session'
import { PermissionGuard } from './permissions'

export function safeDestination(value: unknown) {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    Array.from(value).some((c) => c.charCodeAt(0) < 32)
  )
    return '/'
  try {
    const url = new URL(value, location.origin)
    if (
      url.origin !== location.origin ||
      url.pathname.startsWith('//') ||
      /%2f|%5c/i.test(url.pathname)
    )
      return '/'
    if (
      [dashboard, ...sections, ...details].some((item) =>
        matchPath(item.path, url.pathname),
      )
    )
      return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
  return '/'
}
export function AuthBoundary() {
  const phase = useAuth((state) => state.phase)
  const { t } = useTranslation()
  if (phase === 'initializing') return <Loading />
  if (phase === 'unavailable')
    return (
      <EmptyState title={t('restoreError')}>
        <Button onClick={() => void restore()}>{t('retry')}</Button>
        <Button variant="outline" onClick={logout}>
          {t('logout')}
        </Button>
      </EmptyState>
    )
  return <Outlet />
}
export function ProtectedRoute() {
  const session = useAuth((state) => state.session)
  const loc = useLocation()
  return session ? (
    <Outlet />
  ) : (
    <Navigate
      replace
      to="/login"
      state={{ from: safeDestination(loc.pathname + loc.search + loc.hash) }}
    />
  )
}
export function PublicOnlyRoute() {
  const session = useAuth((state) => state.session)
  const { state } = useLocation()
  return session ? (
    <Navigate replace to={safeDestination(state?.from)} />
  ) : (
    <Outlet />
  )
}
export function PermissionRoute({ permission }: { permission: string }) {
  const { t } = useTranslation()
  return (
    <PermissionGuard
      permission={permission}
      fallback={<EmptyState title={t('forbidden')} />}
    >
      <Outlet />
    </PermissionGuard>
  )
}

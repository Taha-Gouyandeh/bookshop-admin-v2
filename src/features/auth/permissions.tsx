import type { ReactNode } from 'react'
import { useAuth } from './session'

export function hasPermission(
  granted: readonly string[] | undefined,
  required: string,
) {
  return Boolean(required && granted?.includes(required))
}
export function usePermission(required: string) {
  return useAuth((state) =>
    hasPermission(state.session?.permission_list, required),
  )
}
export function PermissionGuard({
  permission,
  children,
  fallback = null,
}: {
  permission: string
  children: ReactNode
  fallback?: ReactNode
}) {
  return usePermission(permission) ? children : fallback
}

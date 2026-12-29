import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster, Loading, ErrorState } from '@/shared/ui/elements'
import { DirectionProvider } from '@radix-ui/react-direction'
import { Provider as TooltipProvider } from '@radix-ui/react-tooltip'
import { queryClient as client } from '@/shared/api/query'
import {
  AuthBoundary,
  ProtectedRoute,
  PublicOnlyRoute,
  PermissionRoute,
} from '@/features/auth/guards'
import { restore } from '@/features/auth/session'
import { sections, details, requiredPermission } from '@/app/navigation'
import i18n from '@/app/i18n'
import { applyPreferences, usePreferences } from '@/features/preferences/store'
import '@/app/styles.css'

const system = window.matchMedia('(prefers-color-scheme: dark)')
function syncPreferences() {
  const prefs = usePreferences.getState()
  applyPreferences(prefs, system.matches)
  if (i18n.language !== prefs.locale) void i18n.changeLanguage(prefs.locale)
  document.title = i18n.t('title', { lng: prefs.locale })
}
syncPreferences()
const unsubscribe = usePreferences.subscribe(syncPreferences)
system.addEventListener('change', syncPreferences)
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    unsubscribe()
    system.removeEventListener('change', syncPreferences)
  })

void restore()
const catalogRoutes: Record<
  string,
  () => Promise<{ Component: React.ComponentType }>
> = {
  '/product': () => import('@/features/products/list'),
  '/product/info/:id': () => import('@/features/products/detail'),
  '/product/new': () => import('@/features/products/form'),
  '/product/edit/:id': () => import('@/features/products/form'),
  '/category': () => import('@/features/categories/route'),
  '/category/children/:id': () => import('@/features/categories/route'),
  '/publisher': () => import('@/features/publishers/route'),
  '/pricing': () => import('@/features/pricing/list'),
  '/pricing/new': () => import('@/features/pricing/form'),
  '/pricing/edit/:id': () => import('@/features/pricing/form'),
}
const router = createBrowserRouter([
  {
    HydrateFallback: Loading,
    errorElement: <ErrorState retry={() => window.location.reload()} />,
    Component: AuthBoundary,
    children: [
      {
        Component: PublicOnlyRoute,
        children: [
          { path: '/login', lazy: () => import('@/features/login/route') },
        ],
      },
      {
        Component: ProtectedRoute,
        children: [
          {
            lazy: () => import('@/app/shell/layout'),
            children: [
              {
                index: true,
                handle: 'dashboard',
                lazy: () => import('@/features/dashboard/route'),
              },
              ...[...sections, ...details, { path: '*', key: 'missing' }].map(
                (item) => {
                  const permission = requiredPermission(item)
                  const route = {
                    path: item.path,
                    handle: item.key,
                    lazy:
                      catalogRoutes[item.path] ??
                      (() => import('@/app/unavailable')),
                  }
                  return permission === undefined
                    ? route
                    : {
                        element: <PermissionRoute permission={permission} />,
                        children: [route],
                      }
                },
              ),
            ],
          },
        ],
      },
    ],
  },
])
function App() {
  const { locale, theme } = usePreferences()
  return (
    <QueryClientProvider client={client}>
      <DirectionProvider dir={locale === 'fa' ? 'rtl' : 'ltr'}>
        <TooltipProvider delayDuration={350}>
          <RouterProvider router={router} />
        </TooltipProvider>
      </DirectionProvider>
      <Toaster theme={theme} dir={locale === 'fa' ? 'rtl' : 'ltr'} />
    </QueryClientProvider>
  )
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

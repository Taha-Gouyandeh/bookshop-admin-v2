import { logout, useAuth } from '@/features/auth/session'
import { useState, useEffect } from 'react'
import { Link, Outlet, useLocation, useMatches } from 'react-router'
import { useTranslation } from 'react-i18next'
import {
  ChevronDown,
  LogOut,
  Menu as MenuIcon,
  PanelLeft,
  UserRound,
} from 'lucide-react'
import { sections } from '@/app/navigation'
import { Sidebar } from './sidebar'
import { usePreferences } from '@/features/preferences/store'
import { Appearance } from '@/features/preferences/route'
import { Button } from '@/shared/ui/button'
import { Breadcrumbs } from '@/shared/ui/elements'
import {
  DropdownMenu,
  Menu,
  menuItem,
  Sheet,
  Tooltip,
} from '@/shared/ui/overlays'
import { cn } from '@/shared/lib/utils'

function Profile() {
  const { t } = useTranslation()
  const session = useAuth((state) => state.session)
  const name =
    [session?.first_name, session?.last_name]
      .filter(Boolean)
      .join(' ')
      .trim() ||
    session?.phone ||
    t('admin')
  return (
    <DropdownMenu
      trigger={
        <Button
          variant="ghost"
          className="h-11 px-1 text-foreground"
          aria-label={t('profile')}
        >
          <span className="grid size-9 place-items-center rounded-full bg-accent text-primary [&_svg]:size-5">
            <UserRound />
          </span>
          <span className="hidden max-w-36 truncate sm:inline">{name}</span>
          <ChevronDown className="hidden sm:block" />
        </Button>
      }
    >
      <Menu.Label className="max-w-56 truncate border-b px-3 py-2 font-semibold">
        {name}
      </Menu.Label>
      <Menu.Item asChild className={menuItem}>
        <Link to="/info">
          <UserRound />
          {t('profile')}
        </Link>
      </Menu.Item>
      <Menu.Item className={menuItem} onSelect={logout}>
        <LogOut />
        {t('logout')}
      </Menu.Item>
    </DropdownMenu>
  )
}
export function Component() {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  const key = String(useMatches().at(-1)?.handle)
  const parent = sections.find((section) =>
    pathname.startsWith(section.path + '/'),
  )
  const items = [{ label: t(key) }] as { label: string; path?: string }[]
  if (parent)
    items.unshift({
      label: t(parent.key),
      path:
        parent.path +
        (parent.path === '/category' ||
        parent.path === '/pricing' ||
        parent.path === '/product'
          ? search
          : ''),
    })
  if (pathname !== '/') items.unshift({ label: t('dashboard'), path: '/' })
  const { collapsed, toggleSidebar } = usePreferences()
  const [mobile, setMobile] = useState(false)
  const label = t(collapsed ? 'expand' : 'collapse')
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)')
    const close = () => setMobile(false)
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [])
  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 bg-card focus:not-sr-only focus:fixed focus:p-4"
      >
        {t('skip')}
      </a>
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 overflow-x-hidden overflow-y-auto border-e bg-card transition-[width] duration-200 lg:block',
          collapsed ? 'w-20' : 'w-64',
        )}
      >
        <Sidebar compact={collapsed} />
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-[68px] items-center gap-2 border-b bg-card px-3 sm:gap-4 sm:px-7">
          <Sheet
            title={t('navigation')}
            open={mobile}
            onOpenChange={setMobile}
            trigger={
              <Button
                className="size-10 shrink-0 p-0 lg:hidden [&_svg]:size-5"
                variant="ghost"
                aria-label={t('navigation')}
              >
                <MenuIcon />
              </Button>
            }
          >
            <Sidebar close={() => setMobile(false)} />
          </Sheet>
          <Tooltip label={label}>
            <Button
              variant="ghost"
              aria-expanded={!collapsed}
              aria-label={label}
              onClick={toggleSidebar}
              className="hidden size-9 p-0 lg:flex rtl:[&_svg]:rotate-180 [&_svg]:size-5"
            >
              <PanelLeft />
            </Button>
          </Tooltip>
          <div className="hidden h-5 border-s sm:block" />
          <Breadcrumbs items={items} />
          <div className="ms-auto flex shrink-0 items-center gap-2 sm:gap-4">
            <Appearance />
            <div className="h-6 border-s" />
            <Profile />
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto max-w-[1272px] space-y-6 p-4 outline-none sm:p-8 xl:px-12"
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}

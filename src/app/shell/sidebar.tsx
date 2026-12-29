import { usePreferences } from '@/features/preferences/store'
import { NavLink, useLocation } from 'react-router'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { dashboard, useNavigation } from '@/app/navigation'
import { Brand } from '@/shared/ui/brand'
import { Tooltip } from '@/shared/ui/overlays'
import { cn } from '@/shared/lib/utils'

export function Sidebar({
  compact = false,
  close,
}: {
  compact?: boolean
  close?: () => void
}) {
  const { t } = useTranslation()
  const groups = useNavigation()
  const { pathname } = useLocation()
  const { folded, setFolded } = usePreferences()
  function link({ path, key, icon: Icon }: typeof dashboard) {
    const row = (
      <NavLink
        key={path}
        to={path}
        aria-label={t(key)}
        onClick={close}
        className={({ isActive }) =>
          cn(
            'flex h-11 whitespace-nowrap items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
            compact && 'justify-center',
            isActive
              ? 'bg-accent text-accent-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )
        }
      >
        <Icon size={19} aria-hidden />
        {!compact && t(key)}
      </NavLink>
    )
    return compact ? (
      <Tooltip label={t(key)} key={path}>
        {row}
      </Tooltip>
    ) : (
      row
    )
  }
  return (
    <>
      <div
        className={cn(
          'flex h-[76px] items-center',
          compact ? 'justify-center' : 'px-6',
        )}
      >
        <Brand compact={compact} />
      </div>
      <nav aria-label={t('navigation')} className="space-y-5 px-4 py-4">
        {link(dashboard)}
        {groups.map(({ key, items }) => {
          const active = items.some(
            (item) => pathname.split('/')[1] === item.path.slice(1),
          )
          const open = compact || !folded.includes(key)
          return (
            <div className="border-t pt-4" key={key}>
              {!compact && (
                <button
                  aria-expanded={open}
                  className={cn(
                    'mb-2 flex w-full items-center justify-between px-3 py-1.5 text-xs font-semibold text-muted-foreground',
                    active && 'text-primary',
                  )}
                  onClick={() =>
                    setFolded(
                      open
                        ? [...folded, key]
                        : folded.filter((value) => value !== key),
                    )
                  }
                >
                  {t(key)}
                  <ChevronDown
                    size={15}
                    className={cn(
                      'transition-transform',
                      !open && '-rotate-90 rtl:rotate-90',
                    )}
                  />
                </button>
              )}
              <div
                className={cn(
                  'grid transition-[grid-template-rows]',
                  open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                )}
                inert={!open}
              >
                <div className="space-y-1 overflow-hidden">
                  {items.map(link)}
                </div>
              </div>
            </div>
          )
        })}
      </nav>
    </>
  )
}

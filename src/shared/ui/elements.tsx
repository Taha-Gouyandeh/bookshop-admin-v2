import type { ComponentProps, ReactNode } from 'react'
import { ChevronRight, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'
import { Button } from './button'
export { toast, Toaster } from 'sonner'

const control =
  'h-12 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-sm shadow-xs placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/15 focus:outline-none disabled:opacity-50'
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(control, className)} {...props} />
}
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(control, className)} {...props} />
}
export function Card({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'rounded-2xl border bg-card text-card-foreground shadow-xs',
        className,
      )}
      {...props}
    />
  )
}
export function Badge({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground',
        className,
      )}
      {...props}
    />
  )
}
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-lg bg-muted', className)}
      {...props}
    />
  )
}
export function PageHeader({
  title,
  actions,
}: {
  title: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="min-w-0 wrap-anywhere text-2xl font-bold tracking-tight sm:text-[1.7rem]">
        {title}
      </h1>
      {actions}
    </div>
  )
}
export function Breadcrumbs({
  items,
}: {
  items: { label: string; path?: string }[]
}) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('crumbs')} className="min-w-0">
      <ol className="flex items-center gap-2 text-sm">
        {items.map(({ label, path }, i) => (
          <li
            key={i}
            className={cn(
              'min-w-0 items-center gap-2',
              path ? 'hidden sm:flex' : 'flex',
            )}
          >
            {i > 0 && (
              <ChevronRight
                aria-hidden
                className="hidden size-4 shrink-0 text-muted-foreground sm:block rtl:rotate-180"
              />
            )}
            {path ? (
              <Link
                className="truncate text-muted-foreground hover:text-primary"
                to={path}
              >
                {label}
              </Link>
            ) : (
              <span className="truncate font-medium" aria-current="page">
                {label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
export function Loading() {
  const { t } = useTranslation()
  return (
    <div
      className="grid min-h-40 place-items-center text-primary"
      role="status"
    >
      <LoaderCircle aria-hidden className="animate-spin" />
      <span className="sr-only">{t('loading')}</span>
    </div>
  )
}
export function EmptyState({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <Card className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </Card>
  )
}
export function ErrorState({
  retry,
  message,
}: {
  retry: () => void
  message?: string
}) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="flex flex-col items-center gap-4 p-10">
      <TriangleAlert className="text-destructive" aria-hidden />
      {message ?? t('error')}
      <Button onClick={retry}>{t('retry')}</Button>
    </div>
  )
}

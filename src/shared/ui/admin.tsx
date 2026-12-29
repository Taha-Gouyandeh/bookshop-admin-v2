import { useRef, type Ref, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Ellipsis, type LucideIcon } from 'lucide-react'
import * as Alert from '@radix-ui/react-alert-dialog'
import {
  useMutation,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { errorKey } from '@/shared/api/catalog'
import { formatPrice, normalizeDigits } from '@/shared/lib/numbers'
import { Badge, Input, toast } from './elements'
import { Button } from './button'
import { Dialog, DropdownMenu, Menu, menuItem } from './overlays'
import { cn } from '@/shared/lib/utils'

export function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation()
  const active = status === 'active'
  return (
    <Badge
      className={cn(
        'gap-1.5',
        active
          ? 'bg-success/10 text-success'
          : 'bg-muted text-muted-foreground',
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {active || status === 'inactive' ? t(status) : status}
    </Badge>
  )
}
export function DateDisplay({ value }: { value: string | null | undefined }) {
  const { i18n } = useTranslation()
  if (!value) return <>—</>
  const date = new Date(value.slice(0, 10))
  if (Number.isNaN(date.valueOf())) return <>{value}</>
  return (
    <time className="text-muted-foreground" dateTime={value}>
      {new Intl.DateTimeFormat(i18n.language === 'fa' ? 'fa-IR' : 'en-US', {
        dateStyle: 'medium',
        timeZone: 'UTC',
      }).format(date)}
    </time>
  )
}
export function PriceInput({
  ref,
  id,
  value,
  onChange,
  invalid,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  ref?: Ref<HTMLInputElement>
  invalid: boolean
}) {
  const { i18n } = useTranslation()
  return (
    <div>
      <Input
        ref={ref}
        id={id}
        dir="ltr"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(normalizeDigits(event.target.value))}
        aria-invalid={invalid}
      />
      <div className="mt-1 min-h-4 text-xs text-muted-foreground">
        {!invalid && formatPrice(value, i18n.language)}
      </div>
    </div>
  )
}
export function FormField({
  label,
  id,
  children,
  error,
}: {
  label: string
  id: string
  children: ReactNode
  error?: string | undefined
}) {
  return (
    <div className="min-w-0 space-y-2">
      <label className="block text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
export type RowAction = {
  label: string
  icon: LucideIcon
  run: () => void
  danger?: boolean
}
export function RowActions({
  name,
  actions,
}: {
  name: string
  actions: RowAction[]
}) {
  const { t } = useTranslation()
  return (
    <DropdownMenu
      trigger={
        <Button
          variant="ghost"
          className="size-9 p-0"
          aria-label={t('actions') + ' ' + name}
        >
          <Ellipsis />
        </Button>
      }
    >
      {actions.map(({ label, icon: Icon, run, danger }) => (
        <Menu.Item
          className={cn(menuItem, danger && 'text-destructive')}
          key={label}
          onSelect={run}
        >
          <Icon />
          {label}
        </Menu.Item>
      ))}
    </DropdownMenu>
  )
}
export function useCatalogWrite<T>(
  write: (value: T) => Promise<unknown>,
  keys: readonly QueryKey[],
  done: () => void,
) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const lock = useRef(false)
  const invalidate = () =>
    Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })))
  const mutation = useMutation({
    mutationFn: write,
    networkMode: 'always',
    onError: async (error) => {
      if (errorKey(error, 'write') === 'unknownWrite') await invalidate()
    },
    onSuccess: async () => {
      await invalidate()
      toast.success(t('saved'))
    },
    onSettled: () => {
      lock.current = false
    },
  })
  return {
    pending: mutation.isPending,
    error: mutation.error,
    submit: (value: T) => {
      if (lock.current) return
      lock.current = true
      mutation.mutate(value, { onSuccess: done })
    },
  }
}
export function WriteError({
  error,
  deleting = false,
}: {
  error: unknown
  deleting?: boolean
}) {
  const { t } = useTranslation()
  return error ? (
    <p role="alert" className="text-sm text-destructive">
      {t(errorKey(error, deleting ? 'delete' : 'write'))}
    </p>
  ) : null
}
type WriteProps = {
  title: string
  close: () => void
  keys: readonly QueryKey[]
}
export function ConfirmDialog({
  title,
  description,
  confirm,
  close,
  keys,
  write,
  danger = false,
}: WriteProps & {
  description: string
  confirm: string
  write: () => Promise<unknown>
  danger?: boolean
}) {
  const { t } = useTranslation()
  const mutation = useCatalogWrite(write, keys, close)
  return (
    <Alert.Root
      open
      onOpenChange={(open) => {
        if (!open && !mutation.pending) close()
      }}
    >
      <Alert.Portal>
        <Alert.Overlay className="pop fixed inset-0 z-40 bg-black/40" />
        <Alert.Content className="pop fixed top-1/2 left-1/2 z-50 w-[min(28rem,92vw)] -translate-1/2 space-y-4 rounded-2xl border bg-card p-6 shadow-lg">
          <Alert.Title className="font-semibold">{title}</Alert.Title>
          <Alert.Description className="wrap-anywhere text-sm text-muted-foreground">
            {description}
          </Alert.Description>
          <WriteError error={mutation.error} deleting={danger} />
          <div className="flex justify-end gap-2">
            <Alert.Cancel asChild>
              <Button disabled={mutation.pending} variant="outline">
                {t('cancel')}
              </Button>
            </Alert.Cancel>
            <Button
              disabled={
                mutation.pending ||
                errorKey(mutation.error, 'write') === 'unknownWrite'
              }
              className={
                danger
                  ? 'bg-destructive text-white hover:bg-destructive/90 dark:text-background'
                  : ''
              }
              onClick={() => mutation.submit(undefined)}
            >
              {mutation.pending ? t('loading') : confirm}
            </Button>
          </div>
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  )
}
const nameSchema = z.string().trim().min(1)
export function NameDialog({
  title,
  label,
  initial = '',
  close,
  keys,
  write,
}: WriteProps & {
  label: string
  initial?: string | undefined
  write: (name: string) => Promise<unknown>
}) {
  const { t } = useTranslation()
  const mutation = useCatalogWrite(write, keys, close)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { name: initial } })
  return (
    <Dialog
      open
      title={title}
      onOpenChange={(open) => {
        if (!open && !mutation.pending) close()
      }}
    >
      <form
        className="mt-5 space-y-5"
        onSubmit={handleSubmit(({ name }) =>
          mutation.submit(nameSchema.parse(name)),
        )}
      >
        <FormField
          id="name"
          label={label}
          error={errors.name ? t('required') : undefined}
        >
          <Input
            id="name"
            aria-invalid={!!errors.name}
            readOnly={mutation.pending}
            {...register('name', {
              validate: (v) => nameSchema.safeParse(v).success,
            })}
          />
        </FormField>
        <WriteError error={mutation.error} />
        <div className="flex justify-end gap-2">
          <Button disabled={mutation.pending} variant="outline" onClick={close}>
            {t('cancel')}
          </Button>
          <Button disabled={mutation.pending} type="submit">
            {mutation.pending ? t('loading') : t('save')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

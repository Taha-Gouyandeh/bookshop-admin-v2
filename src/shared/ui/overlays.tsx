import type { ReactElement, ReactNode } from 'react'
import * as Menu from '@radix-ui/react-dropdown-menu'
import * as Tip from '@radix-ui/react-tooltip'
import * as D from '@radix-ui/react-dialog'
import * as Alert from '@radix-ui/react-alert-dialog'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'
import { Button } from './button'

export function Tooltip({
  label,
  children,
}: {
  label: string
  children: ReactElement
}) {
  return (
    <Tip.Root>
      <Tip.Trigger asChild>{children}</Tip.Trigger>
      <Tip.Portal>
        <Tip.Content
          sideOffset={6}
          className="pop z-60 rounded-lg bg-foreground px-3 py-1.5 text-xs text-background"
        >
          {label}
        </Tip.Content>
      </Tip.Portal>
    </Tip.Root>
  )
}
export function DropdownMenu({
  trigger,
  children,
}: {
  trigger: ReactElement
  children: ReactNode
}) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          className="pop z-50 min-w-44 rounded-xl border bg-popover p-1.5 text-sm text-popover-foreground shadow-lg"
        >
          {children}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
export const menuItem =
  'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 outline-none data-highlighted:bg-muted [&_svg]:size-4'
export { Menu }

const overlay = 'fixed inset-0 z-40 bg-black/40 pop'
const modal =
  'fixed top-1/2 left-1/2 z-50 w-[min(28rem,92vw)] -translate-1/2 rounded-2xl border bg-card p-6 shadow-lg pop'
type DialogProps = {
  title: string
  children: ReactNode
  trigger?: ReactElement
  open?: boolean
  onOpenChange?: (value: boolean) => void
}
export function Dialog({
  title,
  children,
  trigger,
  sheet = false,
  className,
  ...props
}: DialogProps & { sheet?: boolean; className?: string }) {
  const { t } = useTranslation()
  return (
    <D.Root {...props}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className={overlay} />
        <D.Content
          aria-describedby={undefined}
          className={
            sheet
              ? 'sheet fixed inset-y-0 start-0 z-50 w-[min(19rem,88vw)] overflow-auto bg-card shadow-lg'
              : cn(modal, className)
          }
        >
          <D.Title className={cn('font-semibold', sheet && 'sr-only')}>
            {title}
          </D.Title>
          <D.Close asChild>
            <Button
              variant="ghost"
              aria-label={t('close')}
              className="absolute end-3 top-4 size-9 px-0"
            >
              <X />
            </Button>
          </D.Close>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
export function Sheet(props: DialogProps) {
  return <Dialog {...props} sheet />
}
export function AlertDialog({
  trigger,
  title,
  children,
  cancel,
  confirm,
  onConfirm,
}: DialogProps & { cancel: string; confirm: string; onConfirm: () => void }) {
  return (
    <Alert.Root>
      {trigger && <Alert.Trigger asChild>{trigger}</Alert.Trigger>}
      <Alert.Portal>
        <Alert.Overlay className={overlay} />
        <Alert.Content className={modal}>
          <Alert.Title className="font-semibold">{title}</Alert.Title>
          <Alert.Description className="my-4 text-sm text-muted-foreground">
            {children}
          </Alert.Description>
          <div className="flex justify-end gap-2">
            <Alert.Cancel asChild>
              <Button variant="outline">{cancel}</Button>
            </Alert.Cancel>
            <Alert.Action asChild>
              <Button onClick={onConfirm}>{confirm}</Button>
            </Alert.Action>
          </div>
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  )
}

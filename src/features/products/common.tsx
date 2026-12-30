import { BookOpen } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { ConfirmDialog } from '@/shared/ui/admin'
import {
  imageUrl,
  productKeys,
  products,
  type Product,
  type Media,
} from './api'
export function useProduct(id: string, editing = false) {
  return useQuery({
    queryKey: productKeys.detail(id),
    queryFn: ({ signal }) => products.detail(id, signal),
    enabled: !!id,
    refetchOnWindowFocus: !editing,
    refetchOnReconnect: !editing,
    networkMode: 'always',
  })
}
export function Cover({
  item,
  className,
}: {
  item: Media | undefined
  className: string
}) {
  const url = imageUrl(item)
  return url ? (
    <img
      alt=""
      loading="lazy"
      src={url}
      className={className + ' rounded object-contain'}
    />
  ) : (
    <span
      className={
        className +
        ' inline-grid place-items-center rounded bg-muted text-muted-foreground'
      }
    >
      <BookOpen size={18} />
    </span>
  )
}
export function Toggle({ item, close }: { item: Product; close: () => void }) {
  const { t } = useTranslation()
  return (
    <ConfirmDialog
      title={t('changeStatus')}
      description={t('togglePrompt', { name: item.title ?? item.id })}
      confirm={t(item.status === 'active' ? 'deactivate' : 'activate')}
      close={close}
      keys={[productKeys.all]}
      write={() => products.toggle(item.id)}
    />
  )
}
export const offers = ['0', '1', '3', '4', '5'] as const

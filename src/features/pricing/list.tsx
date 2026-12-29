import { useNavigate, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { Pencil, Plus } from 'lucide-react'
import { DataTable } from '@/shared/table/table'
import { PageHeader, Badge } from '@/shared/ui/elements'
import { Button } from '@/shared/ui/button'
import { DateDisplay, RowActions } from '@/shared/ui/admin'
import { formatPrice } from '@/shared/lib/numbers'
import { pricing, pricingKeys, type Pricing } from './api'
export function Component() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { search } = useLocation()
  const query = useQuery({
    networkMode: 'always',
    queryKey: pricingKeys.list,
    queryFn: ({ signal }) => pricing.list(signal),
  })
  const columns: ColumnDef<Pricing>[] = [
    {
      id: 'size',
      header: t('size'),
      enableHiding: false,
      cell: ({ row }) => <bdi>{row.original.size}</bdi>,
    },
    {
      id: 'price',
      header: t('pagePrice'),
      cell: ({ row }) => (
        <bdi className="tabular-nums">
          {formatPrice(String(row.original.price), i18n.language)}
        </bdi>
      ),
    },
    {
      id: 'binding',
      header: t('binding'),
      cell: ({ row }) => (
        <bdi className="tabular-nums">
          {formatPrice(String(row.original.bookbinding_price), i18n.language)}
        </bdi>
      ),
    },
    {
      id: 'printing',
      header: t('printing'),
      cell: ({ row }) => (
        <Badge
          className={
            row.original.is_multi_color ? '' : 'bg-muted text-muted-foreground'
          }
        >
          {t(row.original.is_multi_color ? 'color' : 'mono')}
        </Badge>
      ),
    },
    {
      id: 'created',
      header: t('created'),
      cell: ({ row }) => <DateDisplay value={row.original.created_at} />,
    },
    {
      id: 'actions',
      header: t('actions'),
      enableHiding: false,
      cell: ({ row: { original: item } }) => (
        <RowActions
          name={item.size}
          actions={[
            {
              label: t('edit'),
              icon: Pencil,
              run: () =>
                void navigate(
                  '/pricing/edit/' + encodeURIComponent(item.id) + search,
                ),
            },
          ]}
        />
      ),
    },
  ]
  return (
    <>
      <PageHeader
        title={t('pricing')}
        actions={
          <Button onClick={() => void navigate('/pricing/new' + search)}>
            <Plus />
            {t('addPricing')}
          </Button>
        }
      />
      <DataTable
        columns={columns}
        label={t('pricing')}
        rows={query.data ?? []}
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
    </>
  )
}

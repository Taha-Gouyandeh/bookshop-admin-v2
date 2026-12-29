import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { Eye, Pencil, Plus, Power } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/elements'
import { StatusBadge, RowActions } from '@/shared/ui/admin'
import { formatPrice, displayDigits } from '@/shared/lib/numbers'
import { DataTable } from '@/shared/table/table'
import { useListState } from '@/shared/table/state'
import { productKeys, products, type Product } from './api'
import { Cover, Toggle } from './common'
export function Component() {
  const { t, i18n } = useTranslation()
  const state = useListState()
  const navigate = useNavigate()
  const { search } = useLocation()
  const [selected, select] = useState<Product>()
  const query = useQuery({
    queryKey: productKeys.list(state.params),
    queryFn: ({ signal }) => products.list(state.params, signal),
    networkMode: 'always',
  })
  const link = (item: Product, action = 'info') =>
    '/product/' + action + '/' + encodeURIComponent(item.id) + search
  const columns: ColumnDef<Product>[] = [
    {
      id: 'book',
      header: t('bookTitle'),
      enableHiding: false,
      cell: ({ row: { original: p } }) => (
        <Link
          className="flex items-center gap-3 font-semibold hover:text-primary"
          to={link(p)}
        >
          <Cover item={p.content?.[0]} className="h-14 w-10 shrink-0" />
          <bdi>{p.title ?? p.id}</bdi>
        </Link>
      ),
    },
    {
      id: 'author',
      header: t('author'),
      cell: ({ row }) => row.original.author_name ?? '—',
    },
    {
      id: 'publisher',
      header: t('publisher'),
      cell: ({ row }) => row.original.publisher?.name ?? '—',
    },
    {
      id: 'category',
      header: t('category'),
      cell: ({ row }) => row.original.category?.at(-1)?.name ?? '—',
    },
    {
      id: 'price',
      header: t('price'),
      cell: ({ row }) => (
        <bdi className="font-medium tabular-nums">
          {formatPrice(String(row.original.price ?? '—'), i18n.language)}
        </bdi>
      ),
    },
    {
      id: 'amount',
      header: t('stock'),
      cell: ({ row }) =>
        displayDigits(String(row.original.amount ?? '—'), i18n.language),
    },
    {
      id: 'status',
      header: t('status'),
      cell: ({ row }) =>
        row.original.status ? (
          <StatusBadge status={row.original.status} />
        ) : (
          '—'
        ),
    },
    {
      id: 'actions',
      header: t('actions'),
      enableHiding: false,
      cell: ({ row: { original: p } }) => (
        <RowActions
          name={p.title ?? p.id}
          actions={[
            {
              label: t('detail'),
              icon: Eye,
              run: () => void navigate(link(p)),
            },
            {
              label: t('edit'),
              icon: Pencil,
              run: () => void navigate(link(p, 'edit')),
            },
            ...(p.status
              ? [
                  {
                    label: t(p.status === 'active' ? 'deactivate' : 'activate'),
                    icon: Power,
                    run: () => select(p),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ]
  return (
    <>
      <PageHeader
        title={t('products')}
        actions={
          <Button onClick={() => void navigate('/product/new' + search)}>
            <Plus />
            {t('newProduct')}
          </Button>
        }
      />
      <DataTable
        label={t('products')}
        columns={columns}
        rows={query.data?.data ?? []}
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
        pagination={{ state, total: query.data?.total ?? 0 }}
        search={{
          value: state.params.name,
          onChange: state.setName,
          label: t('searchBooks'),
        }}
      />
      {selected && <Toggle item={selected} close={() => select(undefined)} />}
    </>
  )
}

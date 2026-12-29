import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react'
import { DataTable } from '@/shared/table/table'
import { useListState } from '@/shared/table/state'
import { PageHeader } from '@/shared/ui/elements'
import { Button } from '@/shared/ui/button'
import {
  ConfirmDialog,
  DateDisplay,
  NameDialog,
  RowActions,
} from '@/shared/ui/admin'
import { publishers, publisherKeys, type Publisher } from './api'

type Action = { type: 'create' } | { type: 'edit' | 'delete'; item: Publisher }
export function Component() {
  const { t } = useTranslation()
  const [action, setAction] = useState<Action>()
  const close = () => setAction(undefined)
  const state = useListState()
  const query = useQuery({
    networkMode: 'always',
    queryKey: publisherKeys.list(state.params),
    queryFn: ({ signal }) => publishers.list(state.params, signal),
  })
  const columns: ColumnDef<Publisher>[] = [
    {
      id: 'name',
      header: t('publisherName'),
      enableHiding: false,
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-3">
          <span className="hidden size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground sm:grid">
            <Building2 size={17} />
          </span>
          <bdi>{row.original.name}</bdi>
        </span>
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
          name={item.name}
          actions={[
            {
              label: t('edit'),
              icon: Pencil,
              run: () => setAction({ type: 'edit', item }),
            },
            {
              label: t('remove'),
              icon: Trash2,
              danger: true,
              run: () => setAction({ type: 'delete', item }),
            },
          ]}
        />
      ),
    },
  ]
  return (
    <>
      <PageHeader
        title={t('publishers')}
        actions={
          <Button onClick={() => setAction({ type: 'create' })}>
            <Plus />
            {t('addPublisher')}
          </Button>
        }
      />
      <DataTable
        columns={columns}
        label={t('publishers')}
        rows={query.data?.data ?? []}
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
        pagination={{ state, total: query.data?.total ?? 0 }}
        search={{
          value: state.params.name,
          onChange: state.setName,
          label: t('search'),
        }}
      />
      {action &&
        (action.type === 'delete' ? (
          <ConfirmDialog
            title={t('deletePublisher')}
            confirm={t('remove')}
            description={t('deletePrompt', { name: action.item.name })}
            danger
            close={close}
            keys={[publisherKeys.lists]}
            write={() => publishers.remove(action.item.id)}
          />
        ) : (
          <NameDialog
            title={
              action.type === 'edit' ? t('editPublisher') : t('addPublisher')
            }
            label={t('publisherName')}
            initial={action.type === 'edit' ? action.item.name : undefined}
            close={close}
            keys={[publisherKeys.lists]}
            write={(name) =>
              action.type === 'edit'
                ? publishers.edit(action.item.id, name)
                : publishers.create(name)
            }
          />
        ))}
    </>
  )
}

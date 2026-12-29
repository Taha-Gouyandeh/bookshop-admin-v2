import { useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import {
  ArrowLeft,
  ChevronRight,
  Folder,
  FolderPlus,
  FilePlus2,
  Pencil,
  Power,
} from 'lucide-react'
import { DataTable, LoadingSkeleton } from '@/shared/table/table'
import { useListState } from '@/shared/table/state'
import { ErrorState, PageHeader } from '@/shared/ui/elements'
import { Button } from '@/shared/ui/button'
import {
  ConfirmDialog,
  DateDisplay,
  NameDialog,
  RowActions,
  StatusBadge,
} from '@/shared/ui/admin'
import { errorKey } from '@/shared/api/catalog'
import { categories, categoryKeys, type Category, type Ancestor } from './api'

type Crumb = { id: string; name: string }
function ancestry(current: Ancestor, previous: Crumb[]) {
  const result: Crumb[] = []
  const seen = new Set<string>()
  let item: Ancestor | null | undefined = current
  while (item && !seen.has(item.id)) {
    seen.add(item.id)
    result.unshift({ id: item.id, name: item.name })
    item = item.parent
  }
  const first = result[0]!
  const split = previous.findIndex((row) => row.id === first.id)
  const prefix =
    split >= 0
      ? previous.slice(0, split)
      : result.length === 1 && current.parent !== null
        ? previous
        : []
  return [...prefix.filter((row) => !seen.has(row.id)), ...result]
}
function branchPath(id: string) {
  return '/category/children/' + encodeURIComponent(id)
}
export function Component() {
  const { id } = useParams()
  return id ? <Branch key={id} id={id} /> : <Root />
}
function Root() {
  const { t } = useTranslation()
  const state = useListState()
  const query = useQuery({
    networkMode: 'always',
    queryKey: categoryKeys.list(state.params),
    queryFn: ({ signal }) => categories.list(state.params, signal),
  })
  return (
    <CategoryTable
      title={t('categories')}
      trail={[]}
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
  )
}
function Branch({ id }: { id: string }) {
  const { t } = useTranslation()
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const name = params.get('child_name') ?? ''
  const query = useQuery({
    networkMode: 'always',
    queryKey: categoryKeys.branch(id, name),
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => categories.branch(id, name, signal),
  })
  const branch = query.data
  if (query.error)
    return (
      <ErrorState
        retry={() => void query.refetch()}
        message={t(errorKey(query.error))}
      />
    )
  if (!branch) return <LoadingSkeleton />
  const trail = ancestry(branch, Array.isArray(state?.trail) ? state.trail : [])
  const parent = trail.at(-2)
  const rootQuery = new URLSearchParams(params)
  rootQuery.delete('child_name')
  const search = rootQuery.toString() ? '?' + rootQuery : ''
  return (
    <>
      <nav
        aria-label={t('hierarchy')}
        className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
      >
        <Link to={'/category' + search} className="text-primary">
          {t('categories')}
        </Link>
        {trail.map(({ id, name }, index) => (
          <span key={id} className="inline-flex min-w-0 items-center gap-2">
            <ChevronRight className="size-4 rtl:rotate-180" />
            {index === trail.length - 1 ? (
              <bdi aria-current="page" className="wrap-anywhere">
                {name}
              </bdi>
            ) : (
              <Link
                className="wrap-anywhere text-primary"
                to={branchPath(id) + search}
                state={{ trail: trail.slice(0, index) }}
              >
                {name}
              </Link>
            )}
          </span>
        ))}
      </nav>
      <CategoryTable
        title={branch.name}
        trail={trail}
        rows={branch.children ?? []}
        pending={query.isPending || query.isPlaceholderData}
        error={query.error}
        retry={() => void query.refetch()}
        search={{
          value: name,
          label: t('childSearch'),
          onChange: (value) => {
            const updated = new URLSearchParams(params)
            if (value) updated.set('child_name', value)
            else updated.delete('child_name')
            setParams(updated, { replace: true, state })
          },
        }}
      />
      <Link
        className="inline-flex items-center gap-2 text-sm text-primary"
        to={(parent ? branchPath(parent.id) : '/category') + search}
        state={{ trail: trail.slice(0, -2) }}
      >
        <ArrowLeft size={16} className="rtl:rotate-180" />
        {parent ? t('backParent') : t('categories')}
      </Link>
    </>
  )
}
type Action = { type: 'create' } | { type: 'edit' | 'toggle'; item: Category }
type TableProps = Pick<
  Parameters<typeof DataTable<Category>>[0],
  'rows' | 'pending' | 'error' | 'retry' | 'pagination' | 'search'
>
function CategoryTable({
  title,
  trail,
  ...table
}: TableProps & { title: string; trail: Crumb[] }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const [action, setAction] = useState<Action>()
  const current = trail.at(-1)
  const add = current ? t('addChild') : t('addCategory')
  const close = () => setAction(undefined)
  const pathParams = new URLSearchParams(params)
  pathParams.delete('child_name')
  const columns: ColumnDef<Category>[] = [
    {
      id: 'name',
      header: t('categoryName'),
      enableHiding: false,
      cell: ({ row: { original: item } }) => (
        <Link
          state={{ trail }}
          to={{ pathname: branchPath(item.id), search: pathParams.toString() }}
          className="inline-flex min-w-0 items-center gap-3 hover:text-primary"
        >
          <span className="hidden size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground sm:grid">
            <Folder size={17} />
          </span>
          <bdi>{item.name}</bdi>
          <ChevronRight
            size={14}
            className="text-muted-foreground rtl:rotate-180"
          />
        </Link>
      ),
    },
    {
      id: 'status',
      header: t('status'),
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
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
              label: t(
                item.status === 'active'
                  ? 'deactivate'
                  : item.status === 'inactive'
                    ? 'activate'
                    : 'changeStatus',
              ),
              icon: Power,
              run: () => setAction({ type: 'toggle', item }),
            },
          ]}
        />
      ),
    },
  ]
  return (
    <>
      <PageHeader
        title={title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {current && (
              <Link
                className="inline-flex h-10 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-muted"
                to={{
                  pathname: '/product/new',
                  search: new URLSearchParams({
                    categoryId: current.id,
                    categoryName: current.name,
                  }).toString(),
                }}
              >
                <FilePlus2 size={16} />
                {t('newProduct')}
              </Link>
            )}
            <Button onClick={() => setAction({ type: 'create' })}>
              <FolderPlus />
              {add}
            </Button>
          </div>
        }
      />
      <DataTable {...table} columns={columns} label={title} />
      {action &&
        (action.type === 'toggle' ? (
          <ConfirmDialog
            title={t('changeStatus')}
            confirm={t('confirm')}
            description={t('togglePrompt', { name: action.item.name })}
            close={close}
            keys={[categoryKeys.all]}
            write={() => categories.toggle(action.item.id)}
          />
        ) : (
          <NameDialog
            title={action.type === 'edit' ? t('editCategory') : add}
            label={t('categoryName')}
            initial={action.type === 'edit' ? action.item.name : undefined}
            close={close}
            keys={[categoryKeys.all]}
            write={(name) =>
              action.type === 'edit'
                ? categories.rename(action.item.id, name)
                : categories.create(name, current?.id)
            }
          />
        ))}
    </>
  )
}

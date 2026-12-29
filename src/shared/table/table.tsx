import { useEffect, useEffectEvent } from 'react'
import { useSearchParams, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Check, ChevronLeft, ChevronRight, Columns3 } from 'lucide-react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type Table,
  type VisibilityState,
} from '@tanstack/react-table'
import {
  Card,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
} from '@/shared/ui/elements'
import { DropdownMenu, Menu, menuItem } from '@/shared/ui/overlays'
import { Button } from '@/shared/ui/button'
import { errorKey } from '@/shared/api/catalog'
import { pageNumbers, type ListState } from './state'
import { DebouncedSearch } from './search'

export function LoadingSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status" className="space-y-4 p-5">
      <span className="sr-only">{t('loading')}</span>
      {[1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-9" />
      ))}
    </div>
  )
}
export function DataTableColumnVisibility<T>({ table }: { table: Table<T> }) {
  const { t } = useTranslation()
  return (
    <DropdownMenu
      trigger={
        <Button
          variant="outline"
          aria-label={t('columns')}
          className="rounded-lg bg-card px-3"
        >
          <Columns3 />
          <span className="hidden sm:inline">{t('columns')}</span>
        </Button>
      }
    >
      {table
        .getAllLeafColumns()
        .filter((c) => c.getCanHide())
        .map((c) => (
          <Menu.CheckboxItem
            className={menuItem}
            key={c.id}
            checked={c.getIsVisible()}
            onSelect={(e) => e.preventDefault()}
            onCheckedChange={(v) => c.toggleVisibility(v)}
          >
            {String(c.columnDef.header)}
            <Menu.ItemIndicator className="ms-auto text-primary">
              <Check />
            </Menu.ItemIndicator>
          </Menu.CheckboxItem>
        ))}
    </DropdownMenu>
  )
}
type SearchProps = {
  value: string
  onChange: (value: string) => void
  label: string
}
export function DataTableToolbar<T>({
  table,
  search,
  count,
}: {
  table: Table<T>
  search: SearchProps | undefined
  count: number | undefined
}) {
  const { t, i18n } = useTranslation()
  return (
    <div className="flex items-center justify-between gap-3 border-b p-4">
      {search ? (
        <DebouncedSearch {...search} />
      ) : (
        <span className="text-sm text-muted-foreground">
          {count !== undefined &&
            t('total', { countLabel: count.toLocaleString(i18n.language) })}
        </span>
      )}
      <DataTableColumnVisibility table={table} />
    </div>
  )
}
export function DataTablePagination({
  state,
  total,
}: {
  state: ListState
  total: number
}) {
  const { t, i18n } = useTranslation()
  const { page, per_page } = state.params
  const last = Math.max(1, Math.ceil(total / per_page))
  const go = useEffectEvent(state.setPage)
  useEffect(() => {
    if (page > last) go(last, true)
  }, [last, page])
  const number = (n: number) => n.toLocaleString(i18n.language)
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-3">
        <span aria-live="polite">
          {t('total', { countLabel: number(total) })}
        </span>
        <label className="flex items-center gap-2 border-s ps-3">
          {t('pageSize')}
          <Select
            value={per_page}
            className="h-8 w-auto rounded-lg px-2 text-xs"
            onChange={(e) => state.setSize(+e.target.value)}
          >
            {state.sizes.map((size) => (
              <option key={size} value={size}>
                {number(size)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <nav
        aria-label={t('pagination')}
        className="flex flex-wrap items-center gap-0.5"
      >
        <Button
          variant="ghost"
          className="size-8 p-0"
          aria-label={t('previous')}
          disabled={page <= 1}
          onClick={() => state.setPage(page - 1)}
        >
          <ChevronLeft className="rtl:rotate-180" />
        </Button>
        {pageNumbers(page, last).map((n, i) =>
          n === '…' ? (
            <span key={'gap' + i} className="px-1">
              …
            </span>
          ) : (
            <Button
              key={n}
              aria-label={t('pageNumber', { page: number(n) })}
              aria-current={n === page ? 'page' : undefined}
              variant={n === page ? 'default' : 'ghost'}
              className="h-8 min-w-8 px-1 text-xs"
              onClick={() => state.setPage(n)}
            >
              {number(n)}
            </Button>
          ),
        )}
        <Button
          variant="ghost"
          className="size-8 p-0"
          aria-label={t('next')}
          disabled={page >= last}
          onClick={() => state.setPage(page + 1)}
        >
          <ChevronRight className="rtl:rotate-180" />
        </Button>
      </nav>
    </div>
  )
}

type Props<T> = {
  rows: T[]
  columns: ColumnDef<T>[]
  label: string
  pending: boolean
  error: unknown
  retry: () => void
  search?: SearchProps
  pagination?: { state: ListState; total: number }
  visibilityKey?: string
}
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  label,
  pending,
  error,
  retry,
  search,
  pagination,
  visibilityKey = 'hidden',
}: Props<T>) {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const visibility: VisibilityState = Object.fromEntries(
    params
      .getAll(visibilityKey)
      .filter((id) =>
        columns.some((c) => c.id === id && c.enableHiding !== false),
      )
      .map((id) => [id, false]),
  )
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table v8 exposes a mutable table instance. Keep this component uncompiled.
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualFiltering: true,
    enableSorting: false,
    rowCount: pagination?.total ?? rows.length,
    state: {
      columnVisibility: visibility,
      ...(pagination
        ? {
            pagination: {
              pageIndex: pagination.state.params.page - 1,
              pageSize: pagination.state.params.per_page,
            },
          }
        : {}),
    },
    onColumnVisibilityChange: (change) => {
      const next = typeof change === 'function' ? change(visibility) : change
      const query = new URLSearchParams(params)
      query.delete(visibilityKey)
      for (const [id, show] of Object.entries(next))
        if (!show) query.append(visibilityKey, id)
      setParams(query, { replace: true, preventScrollReset: true, state })
    },
  })
  return (
    <Card className="min-w-0 overflow-hidden">
      <DataTableToolbar
        table={table}
        search={search}
        count={pending || error ? undefined : rows.length}
      />
      {error ? (
        <ErrorState retry={retry} message={t(errorKey(error))} />
      ) : pending ? (
        <LoadingSkeleton />
      ) : !rows.length ? (
        <EmptyState title={t(search?.value ? 'noMatches' : 'noRows')}>
          {search?.value && (
            <Button variant="outline" onClick={() => search.onChange('')}>
              {t('clearSearch')}
            </Button>
          )}
        </EmptyState>
      ) : (
        <div className="overflow-auto">
          <table
            aria-label={label}
            className="block w-full text-start text-sm sm:table"
          >
            <thead className="bg-background text-xs text-muted-foreground max-sm:sr-only">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((h) => (
                    <th
                      className="px-5 py-3.5 text-start font-medium last:w-16 last:text-center"
                      scope="col"
                      key={h.id}
                    >
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y max-sm:block">
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="transition-colors hover:bg-muted/50 max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-2 max-sm:p-4"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={
                        cell.column.id === 'actions'
                          ? 'col-start-2 row-start-1 px-2 text-center'
                          : 'min-w-0 wrap-anywhere first:font-medium sm:max-w-64 sm:px-5 sm:py-3 max-sm:col-start-1 max-sm:flex max-sm:items-center max-sm:gap-2'
                      }
                    >
                      {cell.column.id !== 'actions' && (
                        <span className="text-xs text-muted-foreground sm:hidden">
                          {String(cell.column.columnDef.header)}
                        </span>
                      )}
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pagination && !pending && !error && (
        <DataTablePagination {...pagination} />
      )}
    </Card>
  )
}

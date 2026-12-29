import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronRight, FolderOpen } from 'lucide-react'
import { Dialog } from '@/shared/ui/overlays'
import { Button } from '@/shared/ui/button'
import { ErrorState, Loading } from '@/shared/ui/elements'
import { DebouncedSearch } from '@/shared/table/search'
import { errorKey } from '@/shared/api/catalog'
import {
  categories,
  categoryKeys,
  type Category,
} from '@/features/categories/api'
type Choice = { id: string; label: string }
export function CategoryPicker({
  value,
  onSelect,
}: {
  value: Choice
  onSelect: (choice: Choice) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [trail, setTrail] = useState<Category[]>([])
  const [page, setPage] = useState(1)
  const [name, search] = useState('')
  const parent = trail.at(-1)
  const params = { page, per_page: 20, name }
  const roots = useQuery({
    enabled: open && !parent,
    networkMode: 'always',
    queryKey: categoryKeys.list(params),
    queryFn: ({ signal }) => categories.list(params, signal),
  })
  const branch = useQuery({
    enabled: open && !!parent,
    networkMode: 'always',
    queryKey: categoryKeys.branch(parent?.id ?? '', name),
    queryFn: ({ signal }) => categories.branch(parent!.id, name, signal),
  })
  const query = parent ? branch : roots
  const rows = parent ? branch.data?.children : roots.data?.data
  function enter(path: Category[]) {
    setTrail(path)
    search('')
    setPage(1)
  }
  function pick(path: Category[]) {
    onSelect({
      id: path.at(-1)!.id,
      label: path.map((c) => c.name).join(' / '),
    })
    setOpen(false)
  }
  return (
    <Dialog
      title={t('hierarchy')}
      open={open}
      onOpenChange={setOpen}
      className="max-h-[90dvh] overflow-auto"
      trigger={
        <Button
          variant="outline"
          aria-label={t('category')}
          className="h-auto min-h-11 w-full justify-start py-2 text-start"
        >
          <FolderOpen className="shrink-0" />
          <bdi className="wrap-anywhere">
            {value.label || t('selectOption')}
          </bdi>
        </Button>
      }
    >
      <nav
        aria-label={t('hierarchy')}
        className="my-4 flex flex-wrap items-center gap-2 text-sm text-primary"
      >
        <button type="button" onClick={() => enter([])}>
          {t('categories')}
        </button>
        {trail.map((c, i) => (
          <button
            type="button"
            key={c.id}
            onClick={() => enter(trail.slice(0, i + 1))}
          >
            / {c.name}
          </button>
        ))}
      </nav>
      {parent && (
        <Button className="mb-3 w-full" onClick={() => pick(trail)}>
          {t('chooseCategory', { name: parent.name })}
        </Button>
      )}
      <DebouncedSearch
        label={t('search')}
        value={name}
        onChange={(v) => {
          search(v)
          setPage(1)
        }}
      />
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState
          message={t(errorKey(query.error))}
          retry={() => void query.refetch()}
        />
      ) : (
        <div className="mt-3 max-h-[45dvh] divide-y overflow-auto">
          {!rows?.length && (
            <p className="p-4 text-sm text-muted-foreground">
              {t('noMatches')}
            </p>
          )}
          {rows?.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-2 py-1"
            >
              <Button
                variant="ghost"
                className="h-auto min-h-10 flex-1 justify-start text-start wrap-anywhere"
                onClick={() => pick([...trail, c])}
              >
                {c.name}
              </Button>
              <Button
                variant="outline"
                aria-label={t('browse', { name: c.name })}
                onClick={() => enter([...trail, c])}
              >
                <ChevronRight className="rtl:rotate-180" />
              </Button>
            </div>
          ))}
        </div>
      )}
      {!parent && (roots.data?.total ?? 0) > 20 && (
        <div className="mt-3 flex justify-between">
          <Button
            variant="ghost"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {t('previous')}
          </Button>
          <Button
            variant="ghost"
            disabled={page * 20 >= (roots.data?.total ?? 0)}
            onClick={() => setPage(page + 1)}
          >
            {t('next')}
          </Button>
        </div>
      )}
    </Dialog>
  )
}

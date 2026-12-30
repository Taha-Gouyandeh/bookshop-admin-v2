import { useEffect, useId, useState } from 'react'
import { useQuery, type QueryKey } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronsUpDown } from 'lucide-react'
import { Button } from './button'
import { Input, ErrorState } from './elements'
import { Dialog } from './overlays'
import { errorKey } from '@/shared/api/catalog'

type Option = { id: string; label: string }
type Common = {
  label: string
  value: Option | null
  onSelect: (option: Option) => void
}
type Remote = {
  queryKey: QueryKey
  load: (term: string, signal: AbortSignal) => Promise<Option[]>
}
export function RemoteCombobox({ queryKey, load, ...props }: Common & Remote) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [queryTerm, setQueryTerm] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setQueryTerm(term), 350)
    return () => clearTimeout(timer)
  }, [term])
  const query = useQuery({
    queryKey: [...queryKey, queryTerm],
    queryFn: ({ signal }) => load(queryTerm, signal),
    enabled: open && term === queryTerm,
    networkMode: 'always',
  })
  const waiting = term !== queryTerm
  return (
    <Picker
      {...props}
      open={open}
      setOpen={setOpen}
      choices={waiting ? [] : (query.data ?? [])}
      term={term}
      search={setTerm}
      pending={waiting || query.isPending}
      error={!waiting && query.error}
      retry={() => void query.refetch()}
    />
  )
}
export function SearchableCombobox({
  options,
  ...props
}: Common & { options: Option[] }) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  return (
    <Picker
      {...props}
      open={open}
      setOpen={setOpen}
      choices={options.filter((item) =>
        item.label.toLowerCase().includes(term.toLowerCase()),
      )}
      term={term}
      search={setTerm}
    />
  )
}
function Picker({
  label,
  value,
  onSelect,
  open,
  setOpen,
  choices,
  term,
  search,
  pending,
  error,
  retry,
}: Common & {
  open: boolean
  setOpen: (open: boolean) => void
  choices: Option[]
  term: string
  search: (term: string) => void
  pending?: boolean
  error?: unknown
  retry?: () => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const [index, setIndex] = useState(0)
  function select(item: Option) {
    onSelect(item)
    setOpen(false)
    search('')
    setIndex(0)
  }
  return (
    <Dialog
      title={label}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="outline"
          aria-label={label}
          className="h-auto min-h-11 w-full justify-between py-2 text-start"
        >
          <bdi className="min-w-0 wrap-anywhere">
            {value?.label ?? t('selectOption')}
          </bdi>
          <ChevronsUpDown className="shrink-0" />
        </Button>
      }
    >
      <div className="mt-4 space-y-2">
        <Input
          role="combobox"
          autoFocus
          aria-controls={id}
          aria-expanded={!!choices.length}
          aria-activedescendant={choices[index] ? id + '-' + index : undefined}
          aria-autocomplete="list"
          aria-label={t('searchOptions')}
          value={term}
          onChange={(e) => {
            setIndex(0)
            search(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              const next = Math.max(
                0,
                Math.min(
                  choices.length - 1,
                  index + (e.key === 'ArrowDown' ? 1 : -1),
                ),
              )
              setIndex(next)
              document
                .getElementById(id + '-' + next)
                ?.scrollIntoView?.({ block: 'nearest' })
            }
            if (e.key === 'Enter') {
              e.preventDefault()
              if (choices[index] && !error) select(choices[index])
            }
          }}
        />
        {error && retry ? (
          <ErrorState retry={retry} message={t(errorKey(error))} />
        ) : pending ? (
          <p role="status">{t('loading')}</p>
        ) : !choices.length ? (
          <p role="status">{t('noMatches')}</p>
        ) : null}
        <div
          id={id}
          role="listbox"
          aria-label={label}
          className="max-h-60 overflow-auto"
        >
          {!error &&
            choices.map((item, i) => (
              <button
                id={id + '-' + i}
                type="button"
                tabIndex={-1}
                className="block w-full rounded-lg px-3 py-2 text-start hover:bg-muted aria-selected:text-primary data-[active=true]:bg-accent"
                role="option"
                aria-selected={value?.id === item.id}
                data-active={index === i}
                key={item.id}
                onClick={() => select(item)}
              >
                {item.label}
              </button>
            ))}
        </div>
      </div>
    </Dialog>
  )
}

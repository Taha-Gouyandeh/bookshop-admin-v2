import { useEffect, useEffectEvent, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/shared/ui/elements'
type Props = { value: string; onChange: (value: string) => void; label: string }
export function DebouncedSearch({ value, label, onChange }: Props) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(value)
  const [previous, setPrevious] = useState(value)
  if (value !== previous) {
    setPrevious(value)
    setDraft(value)
  }
  const commit = useEffectEvent(onChange)
  useEffect(() => {
    if (draft === value) return
    const timer = setTimeout(() => commit(draft), 350)
    return () => clearTimeout(timer)
  }, [draft, value])
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-sm">
      <Search
        aria-hidden
        size={17}
        className="absolute start-3 top-3 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={draft}
        className="h-10 rounded-lg bg-background px-10 shadow-none [&::-webkit-search-cancel-button]:hidden"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            onChange(draft)
          }
        }}
      />
      {draft && (
        <button
          className="absolute end-0 top-0 grid size-10 place-items-center text-muted-foreground"
          aria-label={t('clearSearch')}
          onClick={() => {
            setDraft('')
            onChange('')
          }}
        >
          <X size={15} />
        </button>
      )}
    </div>
  )
}

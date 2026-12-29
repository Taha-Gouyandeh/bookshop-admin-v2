import { Link, useMatches } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Badge, PageHeader, EmptyState } from '@/shared/ui/elements'
export function Component() {
  const { t } = useTranslation()
  const key = String(useMatches().at(-1)?.handle)
  return (
    <>
      <PageHeader
        title={t(key)}
        actions={key !== 'missing' && <Badge>{t('unavailable')}</Badge>}
      />
      <EmptyState title={t(key === 'missing' ? 'missing' : 'pending')}>
        <Link className="text-sm font-medium text-primary underline" to="/">
          {t('home')}
        </Link>
      </EmptyState>
    </>
  )
}

import { useTranslation } from 'react-i18next'
export function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-3 whitespace-nowrap">
      <img
        className="size-10 shrink-0 dark:invert"
        src="/logo.png"
        alt={compact ? t('brand') : ''}
      />
      {!compact && (
        <div>
          <div className="text-base font-bold">{t('brand')}</div>
          <div className="text-xs text-muted-foreground">{t('panel')}</div>
        </div>
      )}
    </div>
  )
}

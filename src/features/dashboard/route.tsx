import { CalendarDays, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useNavigation } from '@/app/navigation'
import { Card, PageHeader } from '@/shared/ui/elements'
import { Books } from '@/shared/ui/books'

export function Component() {
  const { t, i18n } = useTranslation()
  const groups = useNavigation()
  const date = new Intl.DateTimeFormat(
    i18n.language === 'fa' ? 'fa-IR' : 'en-US',
    { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
  ).format(new Date())
  return (
    <>
      <PageHeader
        title={t('dashboard')}
        actions={
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarDays size={16} />
            {date}
          </span>
        }
      />
      <section className="flex items-center justify-between overflow-hidden rounded-2xl border border-primary/10 bg-banner px-5 sm:px-8">
        <div className="py-7">
          <h2 className="text-lg leading-relaxed font-bold sm:text-2xl">
            {t('welcome')}
          </h2>
          <p className="mt-2 hidden sm:block text-sm leading-6 text-muted-foreground">
            {t('subtitle')}
          </p>
        </div>
        <div className="w-[42%] max-w-96 shrink-0">
          <Books />
        </div>
      </section>
      <div className="space-y-4 pt-2">
        <h2 className="text-lg font-semibold">{t('quick')}</h2>
        <div className="grid items-start gap-5 md:grid-cols-2">
          {groups.map(({ key, items }) => (
            <Card key={key} className="overflow-hidden">
              <h3 className="border-b px-5 py-4 font-semibold">{t(key)}</h3>
              <div className="divide-y px-3">
                {items.map(({ key, path, icon: Icon }) => (
                  <Link
                    className="group flex items-center gap-3 px-2 py-3.5 text-sm font-medium transition-colors hover:bg-muted"
                    key={path}
                    to={path}
                  >
                    <span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground">
                      <Icon size={18} />
                    </span>
                    {t(key)}
                    <ChevronRight className="ms-auto size-4 text-muted-foreground group-hover:text-primary rtl:rotate-180" />
                  </Link>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </>
  )
}

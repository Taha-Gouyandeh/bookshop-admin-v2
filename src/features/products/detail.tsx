import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams, useLocation, useNavigate } from 'react-router'
import { Pencil, Power } from 'lucide-react'
import { errorKey } from '@/shared/api/catalog'
import { Card, PageHeader, Loading, ErrorState } from '@/shared/ui/elements'
import { Button } from '@/shared/ui/button'
import { StatusBadge, DateDisplay } from '@/shared/ui/admin'
import { formatPrice, displayDigits } from '@/shared/lib/numbers'
import { cleanHtml } from '@/shared/lib/html'
import '@/shared/ui/prose.css'
import { useProduct, Toggle, Cover, offers } from './common'
export function Component() {
  const { id = '' } = useParams()
  const { search } = useLocation()
  const navigate = useNavigate()
  const {
    t,
    i18n: { language },
  } = useTranslation()
  const [selected, select] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const { data: p, error, refetch } = useProduct(id)
  if (error)
    return (
      <ErrorState message={t(errorKey(error))} retry={() => void refetch()} />
    )
  if (!p) return <Loading />
  const rate = p.pricing
  const money = (n: string | number | null | undefined) =>
    formatPrice(String(n ?? '—'), language)
  const digits = (n: string | number | null | undefined) =>
    displayDigits(String(n ?? '—'), language)
  const fields = [
    ['author', p.author_name],
    ['publisher', p.publisher?.name],
    [
      'bookLanguage',
      p.language === 'FA' || p.language === 'EN' ? t(p.language) : p.language,
    ],
    ['year', digits(p.publish_date)],
    ['category', p.category?.map((c) => c.name).join(' / ')],
    ['pages', digits(p.paper_count)],
    ['stock', digits(p.amount)],
    ['price', money(p.price)],
    [
      'mode',
      p.is_auto_price == null
        ? null
        : t(p.is_auto_price ? 'autoPrice' : 'manual'),
    ],
    ['size', rate?.size],
    [
      'printing',
      rate?.is_multi_color == null
        ? null
        : t(rate.is_multi_color ? 'color' : 'mono'),
    ],
    ['pagePrice', money(rate?.price)],
    ['binding', money(rate?.bookbinding_price)],
    [
      'placement',
      offers.some((code) => code === String(p.offer))
        ? t('offer' + p.offer)
        : p.offer,
    ],
    ['created', <DateDisplay value={p.created_at} />],
  ] as const
  return (
    <>
      <PageHeader
        title={p.title ?? id}
        actions={
          <div className="flex items-center gap-2">
            {p.status && (
              <>
                <StatusBadge status={p.status} />
                <Button variant="outline" onClick={() => setConfirm(true)}>
                  <Power />
                  {t(p.status === 'active' ? 'deactivate' : 'activate')}
                </Button>
              </>
            )}
            <Button
              onClick={() =>
                void navigate(
                  '/product/edit/' + encodeURIComponent(id) + search,
                )
              }
            >
              <Pencil />
              {t('edit')}
            </Button>
          </div>
        }
      />
      <Card className="grid gap-7 p-5 md:grid-cols-[minmax(12rem,27%)_1fr] sm:p-7">
        <div>
          <div className="grid place-items-center rounded-xl bg-muted p-5">
            <Cover
              item={p.content?.[selected] ?? p.content?.[0]}
              className="h-72 max-w-full shadow-md"
            />
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {p.content?.map((img, i) => (
              <button
                key={img.id}
                aria-label={t('imageN', { n: i + 1 })}
                aria-pressed={i === selected}
                className="rounded border p-1 aria-pressed:ring-2 aria-pressed:ring-primary"
                onClick={() => select(i)}
              >
                <Cover item={img} className="h-14 w-10" />
              </button>
            ))}
          </div>
        </div>
        <dl className="grid content-start grid-cols-2 gap-x-4 gap-y-6 xl:grid-cols-3">
          {fields.map(([label, value]) => (
            <div key={label} className="space-y-1.5 wrap-anywhere">
              <dt className="text-sm text-muted-foreground">{t(label)}</dt>
              <dd className="font-medium">
                <bdi>{value || '—'}</bdi>
              </dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card className="space-y-4 p-6">
        <h2 className="font-bold">{t('description')}</h2>
        <div
          className="book-prose"
          dir="auto"
          dangerouslySetInnerHTML={{ __html: cleanHtml(p.description ?? '') }}
        />
      </Card>
      {confirm && <Toggle item={p} close={() => setConfirm(false)} />}
    </>
  )
}

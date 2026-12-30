import { lazy, Suspense, useRef, useState, type ReactNode } from 'react'
import {
  useBeforeUnload,
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm, useWatch } from 'react-hook-form'
import {
  BookOpen,
  Image,
  Tags,
  Save,
  FolderTree,
  Text,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/shared/ui/button'
import {
  ErrorState,
  PageHeader,
  Card,
  Input,
  Select,
  Loading,
  toast,
} from '@/shared/ui/elements'
import { Dialog } from '@/shared/ui/overlays'
import {
  FormField,
  PriceInput,
  StatusBadge,
  WriteError,
} from '@/shared/ui/admin'
import { RemoteCombobox, SearchableCombobox } from '@/shared/ui/combobox'
import { errorKey } from '@/shared/api/catalog'
import { formatPrice } from '@/shared/lib/numbers'
import { publisherKeys, publishers } from '@/features/publishers/api'
import { pricing, pricingKeys } from '@/features/pricing/api'
import { CategoryPicker } from './category-picker'
import { ProductMediaUploader } from './media'
import { offers, useProduct } from './common'
import { productKeys, products, type Product, type ProductWrite } from './api'
import { initialDraft, draftSchema, type Draft } from './draft'
const RichTextEditor = lazy(() => import('@/shared/ui/rich-text-editor'))

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: LucideIcon
  children: ReactNode
}) {
  return (
    <Card className="min-w-0 space-y-5 p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold">
        <Icon size={18} className="text-primary" />
        {title}
      </h2>
      {children}
    </Card>
  )
}
export function Component() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const detail = useProduct(id, true)
  if (
    id &&
    (detail.isPending || (!detail.isFetchedAfterMount && detail.isFetching))
  )
    return <Loading />
  if (
    id &&
    (detail.error || !detail.data?.status || detail.data.is_auto_price == null)
  )
    return (
      <ErrorState
        retry={() => void detail.refetch()}
        message={t(detail.error ? errorKey(detail.error) : 'invalidResponse')}
      />
    )
  return <ProductForm key={id} item={detail.data} />
}
const validation: Record<keyof Draft, string> = {
  title: 'bookTitleError',
  author_name: 'sizeError',
  publish_date: 'priceError',
  language: 'selectOption',
  amount: 'stockError',
  paper_count: 'pagesError',
  price: 'manualError',
  category: 'selectOption',
  publisher: 'selectOption',
  pricing_id: 'selectOption',
  content: 'imageCount',
  description: 'descriptionError',
  offer: 'selectOption',
  is_auto_price: 'selectOption',
}
function ProductForm({ item }: { item: Product | undefined }) {
  const { t, i18n } = useTranslation()
  const { search } = useLocation()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [initial] = useState(() =>
    initialDraft(item, new URLSearchParams(search)),
  )
  const {
    register,
    handleSubmit,
    control,
    setError,
    clearErrors,
    setValue,
    formState: { isDirty, errors },
  } = useForm<Draft>({ defaultValues: initial })
  const automatic = useWatch({ control, name: 'is_auto_price' })
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const saved = useRef(false)
  const blocker = useBlocker(
    ({ nextLocation }) =>
      !saved.current &&
      nextLocation.pathname !== '/login' &&
      (isDirty || busy || locked.current),
  )
  useBeforeUnload((event) => {
    if (!saved.current && (isDirty || busy || locked.current)) {
      event.preventDefault()
      event.returnValue = true
    }
  })
  const rates = useQuery({
    queryKey: pricingKeys.list,
    queryFn: ({ signal }) => pricing.list(signal),
    networkMode: 'always',
  })
  const options = (rates.data ?? []).map((r) => ({
    id: r.id,
    label: [
      r.size,
      t(r.is_multi_color ? 'color' : 'mono'),
      ...(automatic
        ? [
            formatPrice(String(r.price), i18n.language),
            formatPrice(String(r.bookbinding_price), i18n.language),
          ]
        : []),
    ].join(' · '),
  }))
  const mutation = useMutation({
    networkMode: 'always',
    mutationFn: (payload: ProductWrite) =>
      item
        ? products.edit(item.id, item.status!, payload)
        : products.create(payload),
    onSuccess: (id) => {
      saved.current = true
      void client.invalidateQueries({
        queryKey: productKeys.all,
        refetchType: 'none',
      })
      toast.success(t('saved'))
      const query = new URLSearchParams(search)
      query.delete('categoryId')
      query.delete('categoryName')
      void navigate(
        '/product/info/' +
          encodeURIComponent(id) +
          (query.size ? '?' + query : ''),
        { replace: true },
      )
    },
    onError: () => {
      locked.current = false
    },
  })
  function submit(data: Draft) {
    if (locked.current || busy) return
    clearErrors()
    const parsed = draftSchema.safeParse(data)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Draft
        setError(key, { type: 'validate', message: validation[key] })
      }
      requestAnimationFrame(() =>
        document
          .querySelector('form [role="alert"]')
          ?.scrollIntoView({ block: 'center' }),
      )
      return
    }
    locked.current = true
    mutation.mutate(parsed.data)
  }
  function message(key: keyof Draft) {
    return errors[key] ? t(validation[key]) : undefined
  }
  function input(
    key: 'title' | 'author_name' | 'publish_date' | 'amount' | 'paper_count',
    label: string,
  ) {
    return (
      <FormField id={key} label={t(label)} error={message(key)}>
        <Input
          id={key}
          inputMode={
            key === 'title' || key === 'author_name' ? 'text' : 'numeric'
          }
          dir="auto"
          aria-invalid={!!errors[key]}
          {...register(key)}
        />
      </FormField>
    )
  }
  return (
    <>
      <PageHeader
        title={t(item ? 'editBook' : 'newProduct')}
        actions={item?.status && <StatusBadge status={item.status} />}
      />
      <form
        onSubmit={(event) => void handleSubmit(submit)(event)}
        noValidate
        className="space-y-5"
      >
        <fieldset
          disabled={mutation.isPending}
          inert={mutation.isPending}
          className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]"
        >
          <div className="min-w-0 space-y-5">
            <Section icon={BookOpen} title={t('basic')}>
              {input('title', 'bookTitle')}
              <div className="grid gap-4 sm:grid-cols-2">
                {input('author_name', 'author')}
                <FormField
                  label={t('publisher')}
                  id="publisher"
                  error={message('publisher')}
                >
                  <Controller
                    control={control}
                    name="publisher"
                    render={({ field }) => (
                      <RemoteCombobox
                        label={t('publisher')}
                        value={field.value.id ? field.value : null}
                        onSelect={field.onChange}
                        queryKey={[...publisherKeys.lists, 'picker']}
                        load={async (name, signal) =>
                          (
                            await publishers.list(
                              { name, page: 1, per_page: 50 },
                              signal,
                            )
                          ).data.map((p) => ({ id: p.id, label: p.name }))
                        }
                      />
                    )}
                  />
                </FormField>
                <FormField
                  label={t('bookLanguage')}
                  id="language"
                  error={message('language')}
                >
                  <Select id="language" {...register('language')}>
                    <option value="EN">{t('EN')}</option>
                    <option value="FA">{t('FA')}</option>
                  </Select>
                </FormField>
                {input('publish_date', 'year')}
              </div>
            </Section>
            <Section icon={Tags} title={t('inventory')}>
              <div className="grid gap-4 sm:grid-cols-2">
                {input('paper_count', 'pages')}
                {input('amount', 'stock')}
                <FormField id="mode" label={t('mode')}>
                  <Controller
                    name="is_auto_price"
                    control={control}
                    render={({ field }) => (
                      <Select
                        id="mode"
                        value={String(field.value)}
                        onChange={(e) => {
                          field.onChange(e.target.value === 'true')
                          setValue('price', '0', { shouldDirty: true })
                          clearErrors('price')
                        }}
                      >
                        <option value="true">{t('autoPrice')}</option>
                        <option value="false">{t('manual')}</option>
                      </Select>
                    )}
                  />
                </FormField>
                <FormField
                  id="pricing_id"
                  label={t('pricing')}
                  error={message('pricing_id')}
                >
                  {rates.error ? (
                    <ErrorState
                      message={t(errorKey(rates.error))}
                      retry={() => void rates.refetch()}
                    />
                  ) : rates.isPending ? (
                    <span>{t('loading')}</span>
                  ) : (
                    <Controller
                      control={control}
                      name="pricing_id"
                      render={({ field }) => (
                        <SearchableCombobox
                          label={t('pricing')}
                          options={options}
                          value={
                            options.find((o) => o.id === field.value) ??
                            (item?.pricing
                              ? {
                                  id: item.pricing.id,
                                  label: item.pricing.size,
                                }
                              : null)
                          }
                          onSelect={(o) => field.onChange(o.id)}
                        />
                      )}
                    />
                  )}
                </FormField>
                {!automatic && (
                  <FormField
                    id="price"
                    label={t('price')}
                    error={message('price')}
                  >
                    <Controller
                      name="price"
                      control={control}
                      render={({ field }) => (
                        <PriceInput
                          id="price"
                          value={field.value}
                          onChange={field.onChange}
                          invalid={!!errors.price}
                        />
                      )}
                    />
                  </FormField>
                )}
              </div>
            </Section>
          </div>
          <div className="min-w-0 space-y-5">
            <Section title={t('classification')} icon={FolderTree}>
              <FormField
                id="category"
                label={t('category')}
                error={message('category')}
              >
                <Controller
                  name="category"
                  control={control}
                  render={({ field }) => (
                    <CategoryPicker
                      value={field.value}
                      onSelect={field.onChange}
                    />
                  )}
                />
              </FormField>
              <FormField
                id="offer"
                label={t('placement')}
                error={message('offer')}
              >
                <Select id="offer" {...register('offer')}>
                  {offers.map((code) => (
                    <option key={code} value={code}>
                      {t('offer' + code)}
                    </option>
                  ))}
                </Select>
              </FormField>
            </Section>
            <Section title={t('images')} icon={Image}>
              <Controller
                control={control}
                name="content"
                render={({ field }) => (
                  <ProductMediaUploader
                    items={field.value}
                    onChange={field.onChange}
                    onBusy={setBusy}
                  />
                )}
              />
              {errors.content && (
                <p role="alert" className="text-sm text-destructive">
                  {message('content')}
                </p>
              )}
            </Section>
          </div>
          <div className="min-w-0 xl:col-span-2">
            <Section title={t('description')} icon={Text}>
              {item && (
                <p className="text-xs text-muted-foreground">
                  {t('legacyHint')}
                </p>
              )}
              <Suspense fallback={<Loading />}>
                <Controller
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <RichTextEditor
                      initial={initial.description}
                      onChange={field.onChange}
                      disabled={mutation.isPending}
                    />
                  )}
                />
              </Suspense>
              {errors.description && (
                <p role="alert" className="text-sm text-destructive">
                  {message('description')}
                </p>
              )}
            </Section>
          </div>
        </fieldset>
        <div className="sticky bottom-2 z-20 flex flex-wrap items-center justify-end gap-2 rounded-xl border bg-card p-3 shadow-md">
          <div className="me-auto text-sm text-muted-foreground">
            {mutation.error ? (
              <WriteError error={mutation.error} />
            ) : Object.keys(errors).length ? (
              t('rejected')
            ) : busy ? (
              t('uploading')
            ) : isDirty ? (
              t('unsaved')
            ) : null}
          </div>
          <Button
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => void navigate('/product' + search)}
          >
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={busy || mutation.isPending}>
            <Save />
            {t(mutation.isPending ? 'loading' : 'save')}
          </Button>
        </div>
      </form>
      {blocker.state === 'blocked' && (
        <Dialog
          open
          title={t('discardTitle')}
          onOpenChange={() => blocker.reset()}
        >
          <p className="my-4 text-sm">{t('discardHint')}</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => blocker.reset()}>
              {t('cancel')}
            </Button>
            <Button
              disabled={mutation.isPending}
              onClick={() => blocker.proceed()}
            >
              {t('discard')}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}

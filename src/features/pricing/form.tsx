import { Controller, useForm } from 'react-hook-form'
import { useLocation, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  Card,
  PageHeader,
  Input,
  Select,
  ErrorState,
} from '@/shared/ui/elements'
import { LoadingSkeleton } from '@/shared/table/table'
import { Button } from '@/shared/ui/button'
import { errorKey } from '@/shared/api/catalog'
import {
  useCatalogWrite,
  WriteError,
  FormField,
  PriceInput,
} from '@/shared/ui/admin'
import {
  pricing,
  pricingKeys,
  rateSchema,
  type Pricing,
  type Rate,
} from './api'

export function Component() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const detail = useQuery({
    networkMode: 'always',
    queryKey: pricingKeys.detail(id),
    queryFn: ({ signal }) => pricing.detail(id, signal),
    enabled: !!id,
  })
  if (id && detail.error)
    return (
      <ErrorState
        retry={() => void detail.refetch()}
        message={t(errorKey(detail.error))}
      />
    )
  if (id && !detail.data) return <LoadingSkeleton />
  return <PricingForm key={id} record={id ? detail.data : undefined} />
}
function PricingForm({ record }: { record: Pricing | undefined }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { search } = useLocation()
  const back = () => void navigate('/pricing' + search, { replace: true })
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<Rate>({
    defaultValues: {
      size: record?.size ?? '',
      price: String(record?.price ?? ''),
      bookbinding_price: String(record?.bookbinding_price ?? ''),
      is_multi_color: record?.is_multi_color ?? false,
    },
  })
  const mutation = useCatalogWrite<Rate>(
    (values) =>
      record ? pricing.edit(record.id, values) : pricing.create(values),
    record
      ? [pricingKeys.list, pricingKeys.detail(record.id)]
      : [pricingKeys.list],
    back,
  )
  return (
    <>
      <PageHeader title={t(record ? 'editPricing' : 'addPricing')} />
      <Card className="max-w-3xl">
        <form onSubmit={handleSubmit(mutation.submit)}>
          <fieldset
            disabled={mutation.pending}
            className="grid min-w-0 gap-5 p-5 sm:grid-cols-2 sm:p-7"
          >
            <FormField
              id="size"
              label={t('size')}
              error={errors.size ? t('sizeError') : undefined}
            >
              <Input
                id="size"
                aria-invalid={!!errors.size}
                {...register('size', {
                  validate: (v) => rateSchema.shape.size.safeParse(v).success,
                })}
              />
            </FormField>
            <FormField id="printing" label={t('printing')}>
              <Controller
                control={control}
                name="is_multi_color"
                render={({ field }) => (
                  <Select
                    id="printing"
                    ref={field.ref}
                    value={String(field.value)}
                    onChange={(event) =>
                      field.onChange(event.target.value === 'true')
                    }
                  >
                    <option value="false">{t('mono')}</option>
                    <option value="true">{t('color')}</option>
                  </Select>
                )}
              />
            </FormField>
            {(['price', 'bookbinding_price'] as const).map((key) => (
              <FormField
                key={key}
                id={key}
                label={t(key === 'price' ? 'pagePrice' : 'binding')}
                error={errors[key] ? t('priceError') : undefined}
              >
                <Controller
                  control={control}
                  name={key}
                  rules={{
                    validate: (v) => rateSchema.shape[key].safeParse(v).success,
                  }}
                  render={({ field }) => (
                    <PriceInput
                      ref={field.ref}
                      id={key}
                      invalid={!!errors[key]}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </FormField>
            ))}
          </fieldset>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t p-5">
            <WriteError error={mutation.error} />
            <Button
              disabled={mutation.pending}
              variant="outline"
              onClick={back}
            >
              {t('cancel')}
            </Button>
            <Button disabled={mutation.pending} type="submit">
              {mutation.pending ? t('loading') : t('save')}
            </Button>
          </div>
        </form>
      </Card>
    </>
  )
}

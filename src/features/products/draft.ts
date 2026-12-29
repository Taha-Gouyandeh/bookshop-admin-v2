import { z } from 'zod'
import { normalizeDigits } from '@/shared/lib/numbers'
import { cleanHtml } from '@/shared/lib/html'
import { offers } from './common'
import type { Product, ProductWrite, Media } from './api'
export function initialDraft(
  item: Product | undefined,
  params: URLSearchParams,
) {
  const prefill = item ? '' : params.get('categoryId') || ''
  return {
    title: item?.title ?? '',
    author_name: item?.author_name ?? '',
    language: item?.language ?? 'EN',
    publish_date: item?.publish_date ?? '',
    publisher: {
      id: item?.publisher?.id ?? '',
      label: item?.publisher?.name ?? '',
    },
    category: {
      id: item?.category?.at(-1)?.id ?? prefill,
      label:
        item?.category?.map((c) => c.name).join(' / ') ||
        (prefill && (params.get('categoryName') || prefill)),
    },
    pricing_id: item?.pricing?.id ?? '',
    paper_count: String(item?.paper_count ?? 1),
    amount: String(item?.amount ?? 1),
    is_auto_price: item?.is_auto_price ?? true,
    price: String(item?.price ?? 0),
    offer: String(item?.offer ?? 0),
    description: cleanHtml(item?.description ?? ''),
    content: item?.content ?? [],
  }
}
export type Draft = ReturnType<typeof initialDraft>
const choice = z.object({ id: z.string().min(1), label: z.string() })
const numeric = z
  .string()
  .transform(normalizeDigits)
  .pipe(z.string().regex(/^\d+$/))
const integer = numeric.refine((v) => Number.isSafeInteger(Number(v)))
export const draftSchema = z
  .object({
    title: z.string().refine((v) => v.trim().length >= 3),
    author_name: z.string().refine((v) => v.trim().length >= 2),
    language: z.enum(['EN', 'FA']),
    publish_date: numeric.refine((v) => v.length >= 2),
    publisher: choice,
    category: choice,
    pricing_id: z.string().min(1),
    paper_count: integer.refine((v) => +v >= 1),
    amount: integer,
    is_auto_price: z.boolean(),
    price: integer,
    offer: z.enum(offers),
    description: z
      .string()
      .transform(cleanHtml)
      .refine(
        (v) =>
          !!new DOMParser()
            .parseFromString(v, 'text/html')
            .body.textContent?.trim(),
      ),
    content: z
      .array(z.custom<Media>((v) => !!(v as Media)?.id))
      .min(1)
      .max(4),
  })
  .refine((v) => v.is_auto_price || Number(v.price) >= 1000, {
    path: ['price'],
  })
  .transform(
    ({
      publisher,
      category,
      content,
      paper_count,
      amount,
      offer,
      price,
      ...rest
    }): ProductWrite => ({
      ...rest,
      publisher_id: publisher.id,
      category_id: category.id,
      content_ids: content.map((m) => m.id),
      paper_count: +paper_count,
      amount: +amount,
      offer: +offer,
      price: rest.is_auto_price ? +price : price,
    }),
  )

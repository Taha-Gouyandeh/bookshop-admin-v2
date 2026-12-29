import { z } from 'zod'
import { api } from '@/shared/api/client'
import { decode, pathId, recordId, timestamp } from '@/shared/api/catalog'
import { normalizeDigits } from '@/shared/lib/numbers'
const amount = z
  .string()
  .transform(normalizeDigits)
  .pipe(z.string().regex(/^\d{2,}$/))
export const rateSchema = z.object({
  size: z.string().trim().min(2),
  price: amount,
  bookbinding_price: amount,
  is_multi_color: z.boolean(),
})
export type Rate = z.output<typeof rateSchema>
const money = z.union([z.string(), z.number().int().nonnegative()])
const pricingRecord = z.object({
  id: recordId,
  size: z.string(),
  price: money,
  bookbinding_price: money,
  is_multi_color: z.boolean(),
  created_at: timestamp,
})
export type Pricing = z.infer<typeof pricingRecord>
export const pricingKeys = {
  list: ['pricing', 'list'] as const,
  detail: (id: string) => ['pricing', 'detail', id] as const,
}
export const pricing = {
  list: async (signal: AbortSignal) =>
    decode(
      z.object({ data: z.array(pricingRecord) }),
      await api.get('pricing', { signal }),
    ).data,
  detail: async (id: string, signal: AbortSignal) =>
    decode(
      z.object({ data: pricingRecord }),
      await api.get('pricing/' + pathId(id), { signal }),
    ).data,
  create: (rate: Rate) =>
    api.request({
      method: 'POST',
      url: 'pricing',
      data: rateSchema.parse(rate),
    }),
  edit: (id: string, rate: Rate) =>
    api.request({
      method: 'PATCH',
      url: 'pricing/' + pathId(id),
      data: rateSchema.parse(rate),
    }),
}

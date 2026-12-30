import { z } from 'zod'
import { api } from '@/shared/api/client'
import {
  decode,
  pathId,
  pageSchema,
  recordId,
  timestamp,
  type ListParams,
} from '@/shared/api/catalog'
import { parseEnv } from '@/shared/config/env'
import { ApiError } from '@/shared/api/transport'

const media = z.object({
  id: recordId,
  path: z.string(),
  created_at: timestamp,
})
export type Media = z.infer<typeof media>
const named = z.object({ id: recordId, name: z.string() })
const status = z.enum(['active', 'inactive'])
const money = z.union([z.number(), z.string()])
const product = z.object({
  id: recordId,
  title: z.string().nullish(),
  author_name: z.string().nullish(),
  language: z.string().nullish(),
  description: z.string().nullish(),
  publish_date: z.string().nullish(),
  status: status.nullish(),
  created_at: timestamp,
  amount: z.number().nullish(),
  paper_count: z.number().nullish(),
  offer: z.number().nullish(),
  price: z.union([z.number(), z.string().regex(/^[0-9]+$/)]).nullish(),
  is_auto_price: z.boolean().nullish(),
  publisher: named.nullish(),
  category: z.array(named).nullish(),
  content: z.array(media).nullish(),
  pricing: z
    .object({
      id: recordId,
      size: z.string(),
      price: money.nullish(),
      bookbinding_price: money.nullish(),
      is_multi_color: z.boolean().nullish(),
    })
    .nullish(),
})
export type Product = z.infer<typeof product>
export type ProductWrite = {
  title: string
  author_name: string
  language: 'EN' | 'FA'
  description: string
  publish_date: string
  amount: number
  paper_count: number
  offer: number
  price: number | string
  is_auto_price: boolean
  publisher_id: string
  category_id: string
  pricing_id: string
  content_ids: string[]
}
const base = parseEnv(import.meta.env).VITE_API_BASE_URL
export function imageUrl(item?: Media) {
  if (!item?.path) return
  try {
    const url = new URL(item.path.replace('uploads/', ''), base)
    if (url.origin === new URL(base).origin && !url.username && !url.password)
      return url.href
  } catch {
    return
  }
}
const url = 'product/admin'
export const productKeys = {
  all: ['product'] as const,
  list: (params: ListParams) => ['product', 'list', params] as const,
  detail: (id: string) => ['product', 'detail', id] as const,
}
export const products = {
  list: async ({ page, per_page, name }: ListParams, signal: AbortSignal) =>
    decode(
      pageSchema(product),
      await api.get(url, {
        params: { page, per_page, name: name || undefined },
        signal,
      }),
    ),
  detail: async (id: string, signal: AbortSignal) => {
    const result = decode(
      z.object({ data: product }),
      await api.get(url + '/' + pathId(id), { signal }),
    ).data
    if (result.id !== id) throw new ApiError('invalidResponse')
    return result
  },
  create: async (data: ProductWrite) =>
    decode(
      z.object({ data: z.object({ id: recordId }) }),
      await api.request({ method: 'POST', url, data }),
    ).data.id,
  edit: async (
    id: string,
    current: z.infer<typeof status>,
    data: ProductWrite,
  ) => {
    await api.request({
      method: 'PATCH',
      url: url + '/' + pathId(id),
      data: { ...data, price: Number(data.price), status: current },
    })
    return id
  },
  toggle: (id: string) =>
    api.request({ method: 'PATCH', url: url + '/status/' + pathId(id) }),
  upload: async (
    file: File,
    signal: AbortSignal,
    progress: (percent: number) => void,
  ) => {
    const data = new FormData()
    data.append('file', file)
    return decode(
      z.object({ data: media }),
      await api.request({
        url: 'content',
        method: 'POST',
        data,
        signal,
        onUploadProgress: (event) =>
          progress(Math.round((event.progress ?? 0) * 100)),
      }),
    ).data
  },
}

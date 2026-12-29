import { z } from 'zod'
import { api } from '@/shared/api/client'
import {
  decode,
  pageSchema,
  pathId,
  recordId,
  timestamp,
  type ListParams,
} from '@/shared/api/catalog'
const publisher = z.object({
  id: recordId,
  name: z.string(),
  created_at: timestamp,
})
export type Publisher = z.infer<typeof publisher>
export const publisherKeys = {
  lists: ['publisher', 'list'] as const,
  list: (params: ListParams) => ['publisher', 'list', params] as const,
}
export const publishers = {
  list: async ({ page, per_page, name }: ListParams, signal: AbortSignal) =>
    decode(
      pageSchema(publisher),
      await api.get('publisher', {
        params: { page, per_page, name: name || undefined },
        signal,
      }),
    ),
  create: (name: string) =>
    api.request({ method: 'POST', url: 'publisher', data: { name } }),
  edit: (id: string, name: string) =>
    api.request({
      method: 'PATCH',
      url: 'publisher/' + pathId(id),
      data: { name },
    }),
  remove: (id: string) =>
    api.request({ method: 'DELETE', url: 'publisher/' + pathId(id) }),
}

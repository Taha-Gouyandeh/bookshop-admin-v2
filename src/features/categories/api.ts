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
const category = z.looseObject({
  id: recordId,
  name: z.string(),
  status: z.string(),
  created_at: timestamp,
})
export type Category = z.infer<typeof category>
export type Ancestor = {
  id: string
  name: string
  parent?: Ancestor | null | undefined
}
const parent: z.ZodType<Ancestor> = z.lazy(() =>
  z.looseObject({ id: recordId, name: z.string(), parent: parent.nullish() }),
)
const branch = category.extend({
  children: z.array(category).nullish(),
  parent: parent.nullish(),
})
export const categoryKeys = {
  all: ['category'] as const,
  list: (params: ListParams) => ['category', 'list', params] as const,
  branch: (id: string, name: string) =>
    ['category', 'branch', id, name] as const,
}
export const categories = {
  list: async (params: ListParams, signal: AbortSignal) =>
    decode(pageSchema(category), await api.get('category', { params, signal })),
  branch: async (id: string, name: string, signal: AbortSignal) =>
    decode(
      branch,
      await api.get('category/' + pathId(id), { params: { name }, signal }),
    ),
  create: (name: string, parent_id?: string) =>
    api.request({
      method: 'POST',
      url: 'category',
      data: parent_id ? { name, parent_id } : { name },
    }),
  rename: (id: string, name: string) =>
    api.request({
      method: 'PATCH',
      url: 'category/' + pathId(id),
      data: { name },
    }),
  toggle: (id: string) =>
    api.request({
      method: 'PATCH',
      url: 'category/change-status/' + pathId(id),
    }),
}

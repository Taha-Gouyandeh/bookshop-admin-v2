import { z } from 'zod'
const token = z.string().regex(/^[!-~]+$/)
const id = z.string().trim().min(1)
export const sessionSchema = z.object({
  id,
  accessToken: token,
  refreshToken: token,
  phone: z.string().nullish(),
  first_name: z.string().nullish(),
  last_name: z.string().nullish(),
  role: z
    .array(z.object({ id, title: z.string() }))
    .nullish()
    .transform((value) => value ?? []),
  permission_list: z
    .array(z.string())
    .nullish()
    .transform((value) => value ?? []),
})
export type Session = z.output<typeof sessionSchema>
const key = 'bookshop.session'
export const tokenStorage = {
  read(): Session | null {
    try {
      const raw = sessionStorage.getItem(key)
      if (raw === null) return null
      return sessionSchema.parse(JSON.parse(raw))
    } catch {
      this.clear()
      return null
    }
  },
  write(session: Session) {
    try {
      sessionStorage.setItem(key, JSON.stringify(sessionSchema.parse(session)))
    } catch {
      this.clear()
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(key)
    } catch {
      // Storage may be disabled. In-memory logout must still complete.
    }
  },
}

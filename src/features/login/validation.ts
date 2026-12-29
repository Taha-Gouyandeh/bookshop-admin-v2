import { z } from 'zod'
import { normalizeDigits } from '@/shared/lib/numbers'
export const phone = z
  .string()
  .transform((value) => normalizeDigits(value).replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^09\d{9}$/))
export const password = z.string().regex(/^(?=.*[a-zA-Z])(?=.*\d).{8,}$/)
export const otp = z
  .string()
  .transform(normalizeDigits)
  .pipe(z.string().regex(/^\d{6}$/))
export const captcha = z.string().trim().length(4).transform(normalizeDigits)

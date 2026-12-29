import { z } from 'zod'
const schema = z.object({
  VITE_API_BASE_URL: z.url({ protocol: /^https$/ }).refine((value) => {
    const url = new URL(value)
    return (
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      value.endsWith('/')
    )
  }, 'Use a public HTTPS base URL ending in a slash'),
})
export function parseEnv(input: unknown) {
  return schema.parse(input)
}

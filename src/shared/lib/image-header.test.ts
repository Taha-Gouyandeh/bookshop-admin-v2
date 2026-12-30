import { it, expect } from 'vitest'
import { acceptsImageHeader, withinImageLimits } from './image-header'
it('limits pixel area and edge lengths before allocating a canvas', () => {
  expect(withinImageLimits(6000, 4000)).toBe(true)
  expect(withinImageLimits(6001, 4000)).toBe(false)
  expect(withinImageLimits(1, 8193)).toBe(false)
  expect(withinImageLimits(0, 0)).toBe(false)
})
it('reads JPEG dimensions after metadata and rejects truncated or incorrectly labeled files', () => {
  const bytes = new Uint8Array(36)
  bytes.set([255, 216, 255, 225, 0, 4, 0, 0, 255, 194, 0, 17, 8, 2, 0, 3, 0])
  expect(acceptsImageHeader('image/jpeg', bytes.buffer)).toBe(true)
  expect(acceptsImageHeader('image/png', bytes.buffer)).toBe(false)
  expect(acceptsImageHeader('image/jpeg', bytes.slice(0, 6).buffer)).toBe(false)
  bytes[15] = 40
  expect(acceptsImageHeader('image/jpeg', bytes.buffer)).toBe(false)
})
it.each(['VP8 ', 'VP8L', 'VP8X'])(
  'recognizes WebP %s and rejects oversized frames',
  (format) => {
    const bytes = new Uint8Array(30)
    bytes.set([...('RIFF0000WEBP' + format)].map((c) => c.charCodeAt(0)))
    if (format === 'VP8 ') bytes[26] = 1
    bytes[28] = 1
    expect(acceptsImageHeader('image/webp', bytes.buffer)).toBe(true)
    bytes.fill(255, 21)
    expect(acceptsImageHeader('image/webp', bytes.buffer)).toBe(false)
  },
)
it('recognizes a 1600 by 800 PNG used for the crop and rejects an oversized width', () => {
  const bytes = new Uint8Array(30)
  bytes.set([
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 6, 64,
    0, 0, 3, 32,
  ])
  expect(acceptsImageHeader('image/png', bytes.buffer)).toBe(true)
  bytes[18] = 33
  expect(acceptsImageHeader('image/png', bytes.buffer)).toBe(false)
})

// Limit the work before the browser allocates a decoded bitmap. The server
// still needs to validate the entire file, including original uploads.
export function withinImageLimits(width: number, height: number) {
  return (
    width > 0 &&
    height > 0 &&
    width * height <= 24000000 &&
    Math.max(width, height) <= 8192
  )
}
export function acceptsImageHeader(type: string, bytes: ArrayBuffer) {
  const view = new DataView(bytes)
  if (view.byteLength < 30) return false
  if (type === 'image/png') {
    return (
      view.getUint32(0) === 0x89504e47 &&
      view.getUint32(4) === 0x0d0a1a0a &&
      view.getUint32(12) === 0x49484452 &&
      withinImageLimits(view.getUint32(16), view.getUint32(20))
    )
  }
  if (type === 'image/webp') {
    if (view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57454250)
      return false
    const format = view.getUint32(12)
    if (format === 0x56503858) {
      // VP8X
      const size = (offset: number) =>
        1 + view.getUint16(offset, true) + view.getUint8(offset + 2) * 65536
      return withinImageLimits(size(24), size(27))
    }
    if (format === 0x5650384c) {
      // VP8L
      const bits = view.getUint32(21, true)
      return withinImageLimits(
        (bits & 0x3fff) + 1,
        ((bits >>> 14) & 0x3fff) + 1,
      )
    }
    return (
      format === 0x56503820 &&
      withinImageLimits(
        view.getUint16(26, true) & 0x3fff,
        view.getUint16(28, true) & 0x3fff,
      )
    )
  }
  if (type !== 'image/jpeg' || view.getUint16(0) !== 0xffd8) return false
  // Skip length-prefixed JPEG metadata until a start-of-frame marker.
  let offset = 2
  while (offset + 9 < view.byteLength) {
    if (view.getUint8(offset++) !== 0xff) return false
    const marker = view.getUint8(offset++)
    if (marker === 0xff) {
      offset--
      continue
    }
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      ![0xc4, 0xc8, 0xcc].includes(marker)
    ) {
      return withinImageLimits(
        view.getUint16(offset + 5),
        view.getUint16(offset + 3),
      )
    }
    const size = view.getUint16(offset)
    if (size < 2) return false
    offset += size
  }
  return false
}

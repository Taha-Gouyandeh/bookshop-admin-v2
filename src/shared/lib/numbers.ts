export function normalizeDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15))
}
export function displayDigits(value: string, locale: string) {
  return locale === 'fa'
    ? value.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!)
    : value
}
export function formatPrice(value: string, locale: string) {
  const digits = normalizeDigits(value)
  if (!/^\d+$/.test(digits)) return value
  return displayDigits(
    digits.replace(/\B(?=(\d{3})+(?!\d))/g, locale === 'fa' ? '٬' : ','),
    locale,
  )
}

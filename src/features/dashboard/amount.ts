export function cents(value: string) {
  const clean = value.trim().replace(/^₱\s*/, '')
  if (!/^(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,2})?$/.test(clean)) return null
  const [whole, fraction = ''] = clean.replaceAll(',', '').split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

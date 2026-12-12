import { scaledDecimal } from '@/shared/lib/numeric'
export function previewAmount(
  quantity: string,
  unitPrice: string | null | undefined,
) {
  try {
    if (unitPrice == null || unitPrice === '') return ''
    return (
      (scaledDecimal(quantity, 2) * scaledDecimal(unitPrice, 0) + 50n) / 100n
    ).toString()
  } catch {
    return ''
  }
}

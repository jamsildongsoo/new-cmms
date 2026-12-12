import type { Dispatch, SetStateAction } from 'react'
import { Button } from '@/shared/ui/Button'
import { DecimalInput } from '@/shared/ui/DecimalInput'
import { Input } from '@/shared/ui/Input'
import { MaterialLookupInput } from '@/shared/lookup/MaterialLookupInput'
import { formatDecimal, scaledDecimal } from '@/shared/lib/numeric'
import { useMetadata } from '@/shared/metadata/metadata'
import type { InventoryItem, InventoryOptions } from './inventory.api'
import type { InventoryType, InventoryKind } from '../inventory.constant'

function amountFor(quantity: string, unitPrice: string) {
  try {
    const value = scaledDecimal(quantity, 2) * scaledDecimal(unitPrice, 0)
    return ((value + 50n) / 100n).toString()
  } catch {
    return '—'
  }
}

function balancePrice(quantity: string, amount: string) {
  try {
    const scaledQuantity = scaledDecimal(quantity, 2)
    return scaledQuantity === 0n ? null : ((BigInt(amount) * 100n) / scaledQuantity).toString()
  } catch {
    return null
  }
}

export function InventoryItems({
  items, setItems, options, disabled, readonly, linked, type, kind, siteId, warehouseId,
}: {
  items: InventoryItem[]
  setItems: Dispatch<SetStateAction<InventoryItem[]>>
  options: Pick<InventoryOptions, 'materials' | 'balances'>
  disabled: boolean
  readonly: boolean
  linked: boolean
  type: InventoryType
  kind: InventoryKind | null
  siteId: string
  warehouseId: string
}) {
  const { numericPrecision } = useMetadata()
  const adjusting = type === 'ADJUST'
  const issuing = type === 'OUT'
  const showCurrent = !readonly && (issuing || adjusting)
  const inputPrice = type === 'IN' && kind === 'GENERAL'
  const columns = adjusting
    ? ['자재', '단위', ...(showCurrent ? ['현재고'] : []), '수량 증감', '금액 증감', '']
    : ['자재', '단위', ...(showCurrent ? ['현재고'] : []), '수량', '단가', '금액', '']

  return (
    <section className="space-y-2">
      <div className="flex justify-between">
        <h2 className="text-base font-semibold">품목</h2>
        {!readonly && !linked && <Button type="button" variant="secondary" disabled={disabled}
          onClick={() => setItems((rows) => [...rows, {
            itemId: crypto.randomUUID(), materialId: '', materialName: '', spec: null,
            baseUnit: '', quantity: '1', unitPrice: '0', amount: '0', refItemId: null,
          }])}>품목 추가</Button>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-xs">
          <thead><tr>{columns.map((label, index) =>
            <th key={index} className="bg-slate-50 p-2 text-left">{label}</th>)}</tr></thead>
          <tbody>
            {items.map((item, index) => {
              const update = (key: keyof InventoryItem, value: string) =>
                setItems((rows) => rows.map((row, rowIndex) =>
                  rowIndex === index ? { ...row, [key]: value } : row))
              const balance = options.balances.find((row) =>
                row.siteId === siteId && row.warehouseId === warehouseId && row.materialId === item.materialId)
              const currentQuantity = balance?.quantity ?? '0'
              const estimatedPrice = balance ? balancePrice(balance.quantity, balance.amount) : null
              const shownPrice = readonly ? item.unitPrice : issuing ? estimatedPrice : item.unitPrice
              const shownAmount = readonly ? item.amount : adjusting ? item.amount
                : shownPrice == null ? '—' : amountFor(item.quantity, shownPrice)
              return <tr key={item.itemId}>
                <td className="border p-1 min-w-56">
                  {readonly || linked
                    ? <span>{item.materialName || item.materialId} ({item.materialId})</span>
                    : <MaterialLookupInput value={item.materialId}
                        onChange={(value) => {
                          const material = options.materials.find((row) => row.materialId === value)
                          setItems((rows) => rows.map((row, rowIndex) => rowIndex === index ? {
                            ...row, materialId: value, materialName: material?.materialName ?? '',
                            spec: material?.spec ?? null, baseUnit: material?.baseUnit ?? '',
                          } : row))
                        }} />}
                  {!readonly && !linked && item.materialName && <span className="block text-slate-600">{item.materialName}</span>}
                </td>
                <td className="border p-1">{item.baseUnit}</td>
                {showCurrent ? <td className="border p-1">
                  {formatDecimal(currentQuantity, numericPrecision.quantity)} {item.baseUnit}
                </td> : null}
                <td className="border p-1">
                  <DecimalInput kind="quantity" signed={adjusting} required
                    aria-label={`${index + 1}행 ${adjusting ? '수량 증감' : '수량'}`}
                    disabled={disabled || linked} value={item.quantity}
                    onChange={(event) => update('quantity', event.target.value)} />
                </td>
                {adjusting ? <td className="border p-1">
                  {readonly ? item.amount : <Input required inputMode="numeric" maxLength={13}
                    aria-label={`${index + 1}행 금액 증감`} disabled={disabled}
                    value={item.amount} onChange={(event) => {
                      if (/^-?\d*$/.test(event.target.value) && event.target.value.replace('-', '').length <= 12)
                        update('amount', event.target.value)
                    }} />}
                </td> : <>
                  <td className="border p-1">
                    {inputPrice && !readonly
                      ? <DecimalInput kind="unitPrice" aria-label={`${index + 1}행 단가`}
                          disabled={disabled} value={item.unitPrice}
                          onChange={(event) => update('unitPrice', event.target.value)} />
                      : shownPrice == null ? '확정 시 계산' : formatDecimal(shownPrice, numericPrecision.unitPrice)}
                  </td>
                  <td className="border p-1">{shownAmount}</td>
                </>}
                <td className="border p-1">
                  {!readonly && !linked && <Button type="button" variant="danger" disabled={disabled}
                    onClick={() => setItems((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}>삭제</Button>}
                </td>
              </tr>
            })}
            {!items.length && <tr><td colSpan={columns.length} className="border p-3 text-center">등록된 품목이 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
      {issuing && !readonly && <p className="text-xs text-slate-600">단가와 금액은 현재고 기준 참고값이며, 확정 시점 잔고로 최종 계산됩니다.</p>}
    </section>
  )
}

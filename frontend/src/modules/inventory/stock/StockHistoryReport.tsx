import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { toMessage } from '@/shared/api/errors'
import { SearchActions } from '@/shared/ui/SearchActions'
import { Select } from '@/shared/ui/Select'
import { ReportTable, type ReportColumn } from '../common/ReportTable'
import type { ReportRow } from '../common/report.types'
import { stockApi } from './stock.api'

const columns: ReportColumn[] = [
  ['postingDate', '전기일'], ['inventoryDocumentId', '문서번호'], ['siteId', '사업장'],
  ['warehouseId', '창고'], ['materialId', '자재'], ['quantityChange', '수량증감'],
  ['amountChange', '금액증감'], ['balanceQuantity', '잔량'], ['balanceAmount', '잔액'],
]
const digits = (value: string) => value.replaceAll('-', '')

export function StockHistoryReport() {
  const { hasPermission } = useAuth()
  const [options, setOptions] = useState<Awaited<ReturnType<typeof stockApi.options>>>({ sites: [], warehouses: [] })
  const [filter, setFilter] = useState({ siteId: '', warehouseId: '', materialId: '', from: '', to: '' })
  const [query, setQuery] = useState(filter)
  const [rows, setRows] = useState<ReportRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => { stockApi.options().then(setOptions).catch((e) => setError(toMessage(e))) }, [])
  useEffect(() => {
    if (!hasPermission('STOCK:read')) return
    stockApi.ledger(Object.fromEntries(Object.entries(query).filter(([, v]) => v).map(([k, v]) => [k, k === 'from' || k === 'to' ? digits(v) : v])))
      .then((value) => setRows(value.map((row) => ({ ...row, postingDate: `${row.postingDate.slice(0, 4)}-${row.postingDate.slice(4, 6)}-${row.postingDate.slice(6)}` }))))
      .catch((e) => { setRows([]); setError(toMessage(e)) }).finally(() => setLoading(false))
  }, [query, hasPermission])
  if (!hasPermission('STOCK:read')) return <p role="alert">조회 권한이 없습니다.</p>
  const warehouses = options.warehouses.filter((w) => !filter.siteId || w.siteId === filter.siteId)
  return <section className="space-y-3">
    <h1 className="text-lg font-semibold">입출고 내역</h1>
    <nav aria-label="재고 보고서" className="flex gap-2 border-b border-slate-200">
      <Link className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100" to="/stock-status">재고현황</Link>
      <Link className="rounded-t-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white" to="/stock-history">입출고 내역</Link>
      <Link className="rounded-t-md px-4 py-2 text-sm text-slate-700 hover:bg-slate-100" to="/stock-ledger">월 수불부</Link>
    </nav>
    <form className="search-form" onSubmit={(e) => { e.preventDefault(); setQuery({ ...filter }) }}>
      <label><span>사업장</span><Select value={filter.siteId} onChange={(e) => setFilter({ ...filter, siteId: e.target.value, warehouseId: '' })}><option value="">전체 사업장</option>{options.sites.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select></label>
      <label><span>창고</span><Select value={filter.warehouseId} onChange={(e) => setFilter({ ...filter, warehouseId: e.target.value })}><option value="">전체 창고</option>{warehouses.map((w) => <option key={`${w.siteId}:${w.value}`} value={w.value}>{w.label}</option>)}</Select></label>
      <label><span>시작일</span><input type="date" value={filter.from} onChange={(e) => setFilter({ ...filter, from: e.target.value })} /></label>
      <label><span>종료일</span><input type="date" value={filter.to} onChange={(e) => setFilter({ ...filter, to: e.target.value })} /></label>
      <SearchActions loading={loading} />
    </form>
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    <ReportTable title="확정 입출고 내역" rows={loading || error ? [] : rows} columns={columns} />
  </section>
}

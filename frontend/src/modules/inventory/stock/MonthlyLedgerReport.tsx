import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { toMessage } from '@/shared/api/errors'
import { SearchActions } from '@/shared/ui/SearchActions'
import { ReportTable, type ReportColumn } from '../common/ReportTable'
import type { ReportRow } from '../common/report.types'
import { stockApi } from './stock.api'

const columns: ReportColumn[] = [
  ['siteId', '사업장'], ['warehouseId', '창고'], ['materialId', '자재'],
  ['openingQuantity', '기초수량'], ['receiptQuantity', '입고수량'], ['issueQuantity', '출고수량'],
  ['adjustQuantity', '조정수량'], ['closingQuantity', '기말수량'],
  ['openingAmount', '기초금액'], ['receiptAmount', '입고금액'], ['issueAmount', '출고금액'], ['closingAmount', '기말금액'],
]
export function MonthlyLedgerReport() {
  const { hasPermission } = useAuth()
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7))
  const [query, setQuery] = useState(month.replace('-', ''))
  const [rows, setRows] = useState<ReportRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => { if (!hasPermission('STOCK:read')) return; stockApi.monthly(query.replace('-', '')).then((v) => setRows(v.warehouses)).catch((e) => { setRows([]); setError(toMessage(e)) }).finally(() => setLoading(false)) }, [query, hasPermission])
  if (!hasPermission('STOCK:read')) return <p role="alert">조회 권한이 없습니다.</p>
  return <section className="space-y-3">
    <h1 className="text-lg font-semibold">월 수불부</h1>
    <nav aria-label="재고 보고서" className="flex gap-2 border-b border-slate-200">
      <Link className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100" to="/stock-status">재고현황</Link>
      <Link className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100" to="/stock-history">입출고 내역</Link>
      <Link className="rounded-t-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white" to="/stock-ledger">월 수불부</Link>
    </nav>
    <form className="search-form" onSubmit={(e) => { e.preventDefault(); setQuery(month.replace('-', '')) }}>
      <label><span>조회월</span><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
      <SearchActions loading={loading} />
    </form>
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    <ReportTable title={`${query.slice(0, 4)}-${query.slice(4)} 수불부`} rows={loading || error ? [] : rows} columns={columns} />
  </section>
}

import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { toMessage } from '@/shared/api/errors'
import { MaterialLookupInput } from '@/shared/lookup/MaterialLookupInput'
import { printDocument } from '@/shared/lib/print'
import { Button } from '@/shared/ui/Button'
import { Select } from '@/shared/ui/Select'
import { SearchActions } from '@/shared/ui/SearchActions'
import { ReportTable, type ReportColumn } from '../common/ReportTable'
import type { ReportRow } from '../common/report.types'
import { formatStockValue } from '../common/report-format'
import { useMetadata } from '@/shared/metadata/metadata'
import { stockApi } from './stock.api'

const columns: ReportColumn[] = [
  ['siteId', '사업장'],
  ['warehouseId', '창고'],
  ['materialDisplay', '자재'],
  ['quantity', '수량'],
  ['amount', '금액'],
  ['averagePrice', '평균단가'],
]

type StockFilter = { siteId: string; warehouseId: string; materialId: string }
const emptyFilter: StockFilter = { siteId: '', warehouseId: '', materialId: '' }

export function StockReport() {
  const { numericPrecision } = useMetadata()
  const { hasPermission } = useAuth()
  const [filter, setFilter] = useState<StockFilter>(emptyFilter)
  const [query, setQuery] = useState<StockFilter>(emptyFilter)
  const [options, setOptions] = useState<Awaited<ReturnType<typeof stockApi.options>>>({ sites: [], warehouses: [] })
  const [rows, setRows] = useState<ReportRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [optionsError, setOptionsError] = useState('')

  useEffect(() => {
    let active = true
    stockApi.options().then((value) => { if (active) setOptions(value) })
      .catch((failure) => { if (active) setOptionsError(toMessage(failure)) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    let active = true
    stockApi.balances(Object.fromEntries(Object.entries(query).filter(([, value]) => value)))
      .then((value) => {
        if (!active) return
        setRows(value.warehouses.map((row) => ({
          ...row,
          materialDisplay: `${row.materialName ?? row.materialId} (${row.materialId})${row.baseUnit ? ` / ${row.baseUnit}` : ''}`,
          averagePrice: row.averagePrice == null ? '—' : row.averagePrice,
        })))
        setError('')
      })
      .catch((failure) => { if (active) { setRows([]); setError(toMessage(failure)) } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [query])

  if (!hasPermission('STOCK:read')) return <Navigate to="/" replace />
  const visibleWarehouses = options.warehouses.filter((warehouse) => !filter.siteId || warehouse.siteId === filter.siteId)
  const print = () => printDocument({
    title: '재고 현황',
    columns: columns.map(([, label]) => label),
    rows: rows.map((row) => columns.map(([key]) => formatStockValue(key, row[key], numericPrecision))),
  })
  const search = (event: FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setQuery({ ...filter })
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <h1 className="text-lg font-semibold">재고 현황</h1>
        <Button variant="secondary" disabled={loading || !!error} onClick={print}>인쇄</Button>
      </div>
      <nav aria-label="재고 보고서" className="flex gap-2 border-b border-slate-200">
        <Link className="rounded-t-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white" to="/stock-status">재고현황</Link>
        <Link className="rounded-t-md px-4 py-2 text-sm text-slate-700 hover:bg-slate-100" to="/stock-history">입출고 내역</Link>
        <Link className="rounded-t-md px-4 py-2 text-sm text-slate-700 hover:bg-slate-100" to="/stock-ledger">월 수불부</Link>
      </nav>
      <form className="search-form" onSubmit={search} onReset={() => {
        setFilter(emptyFilter)
        setLoading(true)
        setError('')
        setQuery(emptyFilter)
      }}>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium">사업장</span>
          <Select aria-label="사업장" value={filter.siteId} onChange={(event) =>
            setFilter((current) => ({ ...current, siteId: event.target.value, warehouseId: '' }))}>
            <option value="">전체 사업장</option>
            {options.sites.map((site) => <option key={site.value} value={site.value}>{site.label} ({site.value})</option>)}
          </Select>
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium">창고</span>
          <Select aria-label="창고" value={filter.warehouseId ? JSON.stringify([filter.siteId, filter.warehouseId]) : ''}
            onChange={(event) => {
              const [siteId, warehouseId] = event.target.value
                ? JSON.parse(event.target.value) as [string, string] : ['', '']
              setFilter((current) => ({ ...current, siteId: siteId || current.siteId, warehouseId }))
            }}>
            <option value="">전체 창고</option>
            {visibleWarehouses.map((warehouse) =>
              <option key={`${warehouse.siteId}:${warehouse.value}`} value={JSON.stringify([warehouse.siteId, warehouse.value])}>
                {warehouse.label} ({warehouse.siteId} / {warehouse.value})
              </option>)}
          </Select>
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium">자재</span>
          <MaterialLookupInput value={filter.materialId}
            onChange={(value) => setFilter((current) => ({ ...current, materialId: value }))} />
        </label>
        <SearchActions loading={loading} />
      </form>
      {(error || optionsError) && <p role="alert" className="text-xs text-red-700">{error || optionsError}</p>}
      {loading && <p className="text-xs">불러오는 중…</p>}
      <ReportTable title="창고별 현재고" rows={loading || error ? [] : rows} columns={columns} />
      <p className="text-xs text-slate-500">수령 대기 재고는 현재고에 포함하지 않습니다. 수량이 0인 자재의 단가는 표시하지 않습니다.</p>
    </section>
  )
}

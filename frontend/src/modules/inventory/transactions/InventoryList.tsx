import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { toMessage } from '@/shared/api/errors'
import { dateInput } from '@/shared/lib/format'
import { printDocument } from '@/shared/lib/print'
import { Button } from '@/shared/ui/Button'
import { DataTable } from '@/shared/ui/DataTable'
import { Pagination } from '@/shared/ui/Pagination'
import { Select } from '@/shared/ui/Select'
import { TypedSearchForm } from '@/shared/ui/TypedSearchForm'
import { inventoryLabel, useMetadata } from '@/shared/metadata/metadata'
import { inventoryApi, type InventoryListItem, type InventorySearchType } from './inventory.api'
import { inventoryMenus, type InventoryMenu } from './inventory.navigation'

const transactionTabs: InventoryMenu[] = ['IN', 'OUT', 'TRANSFER']

export function InventoryList({ mode = 'IN' }: { mode?: InventoryMenu }) {
  const { inventoryVariants, inventoryStatuses } = useMetadata()
  const { hasPermission } = useAuth()
  const navigate = useNavigate()
  const menu = inventoryMenus[mode]
  const [result, setResult] = useState({ items: [] as InventoryListItem[], total: 0, limit: 20 })
  const [search, setSearch] = useState('')
  const [searchType, setSearchType] = useState<InventorySearchType>('id')
  const [status, setStatus] = useState('')
  const [query, setQuery] = useState({ page: 1, searchVal: '', searchType: 'id' as InventorySearchType, status: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const canRead = hasPermission('INVDOC:read')
  const statusLabel = (value: string) =>
    inventoryStatuses.find((item) => item.value === value)?.label ?? value

  useEffect(() => {
    if (!canRead) return
    let active = true
    inventoryApi.list({
      page: query.page,
      searchVal: query.searchVal || undefined,
      searchType: query.searchVal ? query.searchType : undefined,
      status: mode === 'IN' || mode === 'OUT' ? '' : query.status,
      type: menu.type,
      ...(mode === 'OUT' || mode === 'TRANSFER' ? { kind: menu.kind! } : {}),
    }).then((rows) => { if (active) setResult(rows) })
      .catch((failure) => {
        if (active) {
          setError(toMessage(failure))
          setResult({ items: [], total: 0, limit: 20 })
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [query, mode, menu, canRead])

  function change(page: number, value = query.searchVal, selectedStatus = query.status, selectedType: InventorySearchType = query.searchType) {
    setLoading(true)
    setError('')
    setQuery({ page, searchVal: value, searchType: selectedType, status: selectedStatus })
  }
  if (!canRead) return <p role="alert">조회 권한이 없습니다.</p>
  const rows = loading || error ? [] : result.items
  const print = () => printDocument({
    title: `${menu.label} 목록`,
    columns: ['문서번호', '유형', '전기일', '사업장', '창고', '상태'],
    rows: rows.map((row) => [
      row.inventoryDocumentId,
      inventoryLabel(inventoryVariants, row.type, row.kind),
      dateInput(row.postingDate),
      row.siteId,
      row.warehouseId,
      statusLabel(row.status),
    ]),
  })

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <h1 className="text-lg font-semibold">{mode === 'ADJUST' ? '조정' : '재고 거래'}</h1>
        <div className="page-actions">
          <Button variant="secondary" disabled={loading || !!error} onClick={print}>인쇄</Button>
          <Button disabled={!hasPermission('INVDOC:create')}
            onClick={() => navigate(`${menu.path}/new`)}>신규 작성</Button>
        </div>
      </div>
      {mode !== 'ADJUST' && (
        <nav aria-label="재고 거래 유형" className="flex gap-2 border-b border-slate-200">
          {transactionTabs.map((tab) => (
            <Link key={tab} to={inventoryMenus[tab].path}
              aria-current={tab === mode ? 'page' : undefined}
              className={`rounded-t-md px-4 py-2 text-sm ${tab === mode ? 'bg-blue-600 font-semibold text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
              {inventoryMenus[tab].label}
            </Link>
          ))}
        </nav>
      )}
      <TypedSearchForm
        options={[{ value: 'id', label: '문서번호' }, { value: 'createdBy', label: '작성자' }]}
        searchType={searchType} onSearchTypeChange={(value) => setSearchType(value as InventorySearchType)}
        search={search} onSearchChange={setSearch} loading={loading}
        onSubmit={(event) => { event.preventDefault(); change(1, search.trim(), status, searchType) }}
        onReset={() => { setSearch(''); setSearchType('id'); setStatus(''); change(1, '', '', 'id') }}
        extra={mode === 'TRANSFER' || mode === 'ADJUST' ? (
          <label className="block space-y-1.5 lg:max-w-xs">
            <span className="block text-sm font-medium text-slate-700">상태</span>
            <Select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">전체 상태</option>
              {inventoryStatuses.filter((item) => item.value !== 'W').map((item) =>
                <option key={item.value} value={item.value}>{item.label}</option>)}
            </Select>
          </label>
        ) : undefined}
      />
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <DataTable
        gridTemplateColumns="180px 130px 110px 110px 120px 90px"
        rows={rows}
        emptyText={loading ? '불러오는 중…' : '조회된 전표가 없습니다.'}
        columns={[
          { key: 'id', label: '문서번호', render: (row) =>
            <Link className="text-blue-700 underline"
              to={`/inventory-document/${encodeURIComponent(row.inventoryDocumentId)}`}>
              {row.inventoryDocumentId}
            </Link> },
          { key: 'type', label: '유형', render: (row) => inventoryLabel(inventoryVariants, row.type, row.kind) },
          { key: 'date', label: '전기일', render: (row) => dateInput(row.postingDate) },
          { key: 'site', label: '사업장', render: (row) => row.siteId },
          { key: 'warehouse', label: '창고', render: (row) => row.warehouseId },
          { key: 'status', label: '상태', render: (row) => statusLabel(row.status) },
        ]}
      />
      <Pagination page={query.page} limit={result.limit} total={result.total}
        loading={loading} error={Boolean(error)} onChange={change} />
    </section>
  )
}

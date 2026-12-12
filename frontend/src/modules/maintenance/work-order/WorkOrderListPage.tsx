import { Pagination } from '@/shared/ui/Pagination'
// 모듈·권한 원본: backend/src/common/constants/modules.ts (MODULES), backend/src/common/constants/permissions.ts (MODULE_ACTIONS).
import { TypedSearchForm } from '@/shared/ui/TypedSearchForm'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { toMessage } from '@/shared/api/errors'
import { Button } from '@/shared/ui/Button'
import { DataTable } from '@/shared/ui/DataTable'
import { StatusBadge } from '@/shared/ui/StatusBadge'
import {
  getWorkOrders,
  type WorkOrderListItem,
  type WorkOrderSearch,
} from './workOrder.api'

export function WorkOrderListPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const [rows, setRows] = useState<WorkOrderListItem[]>([])
  const [search, setSearch] = useState('')
  const [searchType, setSearchType] = useState('workOrderName')
  const [query, setQuery] = useState<WorkOrderSearch>({ page: 1 })
  const [total, setTotal] = useState(0)
  const [limit, setLimit] = useState(20)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    getWorkOrders(query)
      .then((data) => {
        if (!active) return
        setRows(data.items)
        setTotal(data.total)
        setLimit(data.limit)
        setError(null)
      })
      .catch((e) => {
        if (!active) return
        setRows([])
        setTotal(0)
        setError(toMessage(e))
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [query])
  if (!hasPermission('WRKORD:read')) return <Navigate to="/" replace />
  const filter = (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setQuery({ page: 1, searchVal: search.trim() || undefined, searchType: search.trim() ? searchType as WorkOrderSearch['searchType'] : undefined })
  }
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">작업 오더</h1>
        <div className="page-actions">
          <Button
            disabled={!hasPermission('WRKORD:create')}
            onClick={() => navigate('/work-order/new')}
          >
            신규 작성
          </Button>
        </div>
      </div>
      <TypedSearchForm
        options={[{ value: 'id', label: '문서번호' }, { value: 'documentNo', label: '관리번호' },
          { value: 'workOrderName', label: '작업명' }, { value: 'equipmentId', label: '설비번호' },
          { value: 'createdBy', label: '작성자' }]}
        searchType={searchType} onSearchTypeChange={setSearchType}
        search={search} onSearchChange={setSearch} loading={loading}
        onSubmit={filter}
        onReset={() => {
          setSearch(''); setSearchType('workOrderName'); setLoading(true); setError(null); setQuery({ page: 1 })
        }}
      />
      {error && (
        <div role="alert" className="text-xs text-red-700">
          {error}
        </div>
      )}
      <div className="overflow-x-auto">
        <div className="min-w-[1100px]">
          <DataTable<WorkOrderListItem>
            gridTemplateColumns="minmax(120px,2fr) minmax(180px,3fr) minmax(120px,2fr) minmax(80px,1fr) minmax(80px,1fr) minmax(100px,1fr) minmax(70px,1fr) minmax(90px,1fr)"
            rows={loading || error ? [] : rows}
            emptyText={
              loading
                ? '불러오는 중…'
                : error
                  ? '조회에 실패했습니다.'
                  : '등록된 작업 오더가 없습니다.'
            }
            columns={[
              {
                key: 'documentNo',
                label: '문서번호',
                render: (r) => r.documentNo,
              },
              {
                key: 'workOrderName',
                label: '작업명',
                render: (r) => (
                  <Link
                    className="text-blue-700 underline"
                    to={`/work-order/${encodeURIComponent(r.workOrderId)}`}
                  >
                    {r.workOrderName}
                  </Link>
                ),
              },
              {
                key: 'equipmentId',
                label: '설비',
                render: (r) => r.equipmentId,
              },
              { key: 'typeCode', label: '유형', render: (r) => r.typeCode ?? '-' },
              { key: 'deptId', label: '부서', render: (r) => r.deptId ?? '-' },
              { key: 'plannerId', label: '담당자', render: (r) => r.plannerId ?? '-' },
              {
                key: 'status',
                label: '상태',
                render: (r) => <StatusBadge status={r.status} />,
              },
              { key: 'resultCloseYn', label: '결과', render: (r) => r.resultCloseYn === true ? '결과입력' : '결과입력중' },
            ]}
          />
        </div>
      </div>
      <Pagination
        page={query.page ?? 1}
        limit={limit}
        total={total}
        loading={loading}
        error={Boolean(error)}
        onChange={(page) => {
          setLoading(true)
          setQuery((value) => ({ ...value, page }))
        }}
      />
    </section>
  )
}

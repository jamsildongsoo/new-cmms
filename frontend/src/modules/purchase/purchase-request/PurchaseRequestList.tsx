import { Pagination } from '@/shared/ui/Pagination'
import { dateInput } from '@/shared/lib/format'
// 모듈·권한 원본: backend/src/common/constants/modules.ts (MODULES), backend/src/common/constants/permissions.ts (MODULE_ACTIONS).
import { useStatusLabels } from '@/shared/metadata/metadata'
import { TypedSearchForm } from '@/shared/ui/TypedSearchForm'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { toMessage } from '@/shared/api/errors'
import { printDocument } from '@/shared/lib/print'
import { Button } from '@/shared/ui/Button'
import { DataTable } from '@/shared/ui/DataTable'
import { StatusBadge } from '@/shared/ui/StatusBadge'
import {
  purchaseRequestApi,
  purchaseRequestBase as base,
  purchaseRequestLabel,
  type PurchaseRequestListItem,
} from './purchase-request.api'

export function PurchaseRequestList() {
  const documentStatusLabels = useStatusLabels()
  const { hasPermission } = useAuth(),
    navigate = useNavigate(),
    module = 'PURREQ'
  const [result, setResult] = useState({
      items: [] as PurchaseRequestListItem[],
      total: 0,
      limit: 20,
    }),
    [search, setSearch] = useState(''),
    [searchType, setSearchType] = useState('title'),
    [query, setQuery] = useState({ page: 1, search: '', searchType: 'title' }),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true)
  const rows = loading || error ? [] : result.items
  function change(page: number, value = query.search, type = query.searchType) {
    setLoading(true)
    setError('')
    setQuery({ page, search: value, searchType: type })
  }
  useEffect(() => {
    let active = true
    purchaseRequestApi
      .list(query)
      .then((r) => active && setResult(r))
      .catch((e) => {
        if (active) {
          setResult({ items: [], total: 0, limit: 20 })
          setError(toMessage(e))
        }
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [query])
  if (!hasPermission(`${module}:read`)) return <Navigate to="/" replace />
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap justify-between">
        <h1 className="text-lg font-semibold">{purchaseRequestLabel}</h1>
        <div className="page-actions">
          <Button
            variant="secondary"
            disabled={loading || !!error}
            onClick={() =>
              printDocument({
                title: purchaseRequestLabel + ' 목록 (현재 페이지)',
                columns: ['문서번호', '요청명', '긴급도', '요청일', '사업장', '부서', '요청자', '상태', '구매오더 상태'],
                rows: rows.map((r) => [
                  r.requestId,
                  r.title,
                  r.priorityCode ?? '',
                  dateInput(r.requestDate),
                  r.siteId ?? '',
                  r.deptId ?? '',
                  r.requesterId,
                  documentStatusLabels[r.status] ?? r.status,
                  r.purchaseOrderStatus,
                ]),
              })
            }
          >
            인쇄
          </Button>
          <Button
            disabled={!hasPermission(`${module}:create`)}
            onClick={() => navigate(`${base}/new`)}
          >
            신규 작성
          </Button>
        </div>
      </div>
      <TypedSearchForm
        options={[{ value: 'id', label: '문서번호' }, { value: 'documentNo', label: '관리번호' },
          { value: 'title', label: '제목' }, { value: 'createdBy', label: '작성자' }]}
        searchType={searchType} onSearchTypeChange={setSearchType}
        search={search} onSearchChange={setSearch} loading={loading}
        onSubmit={(event) => { event.preventDefault(); change(1, search.trim(), searchType) }}
        onReset={() => { setSearch(''); setSearchType('title'); change(1, '', 'title') }}
      />
      {error && <p role="alert">{error}</p>}
      <div className="overflow-x-auto">
      <div className="min-w-[1100px]">
      <DataTable
        rows={rows}
        emptyText={loading ? '불러오는 중…' : '등록된 문서가 없습니다.'}
        gridTemplateColumns="minmax(120px,2fr) minmax(200px,3fr) repeat(7,minmax(80px,1fr))"
        columns={[
          {
            key: 'systemDocumentId',
            label: '문서번호',
            render: (r) => r.requestId,
          },
          {
            key: 'title',
            label: '요청명',
            render: (r) => (
              <Link
                className="text-blue-700 underline"
                to={`${base}/${r.requestId}`}
              >
                {r.title}
              </Link>
            ),
          },
          {
            key: 'priorityCode',
            label: '긴급도',
            render: (r) => r.priorityCode || '—',
          },
          {
            key: 'requestDate',
            label: '요청일',
            render: (r) => dateInput(r.requestDate),
          },
          {
            key: 'siteId',
            label: '사업장',
            render: (r) => r.siteId || '—',
          },
          {
            key: 'deptId',
            label: '부서',
            render: (r) => r.deptId || '—',
          },
          {
            key: 'requesterId',
            label: '요청자',
            render: (r) => r.requesterId || '—',
          },
          {
            key: 'status',
            label: '상태',
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: 'purchaseOrderStatus',
            label: '구매오더 상태',
            render: (r) => r.purchaseOrderStatus,
          },
        ]}
      />
      </div>
      </div>
      <Pagination
        page={query.page}
        limit={result.limit}
        total={result.total}
        loading={loading}
        error={Boolean(error)}
        onChange={change}
      />
    </section>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { toMessage } from '@/shared/api/errors'
import { printDocument } from '@/shared/lib/print'
import { Button } from '@/shared/ui/Button'
import { DataTable } from '@/shared/ui/DataTable'
import { Pagination } from '@/shared/ui/Pagination'
import { TypedSearchForm } from '@/shared/ui/TypedSearchForm'
import {
  getEquipmentList, getEquipmentOptions,
  type Equipment, type EquipmentOptions, type EquipmentSearch,
} from './equipment.api'

type SearchType = NonNullable<EquipmentSearch['searchType']>
const emptyFilters = { searchType: 'equipmentName' as SearchType, searchVal: '' }
const printColumns = [
  '설비번호', '설비명', '유형', '사업장', '부서', '제조사', '상태',
]

export function EquipmentListPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const [rows, setRows] = useState<Equipment[]>([])
  const [options, setOptions] = useState<EquipmentOptions>({
    sites: [], departments: [], types: [],
  })
  const [filters, setFilters] = useState({ ...emptyFilters })
  const [query, setQuery] = useState<EquipmentSearch>({ page: 1 })
  const [total, setTotal] = useState(0)
  const [limit, setLimit] = useState(20)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getEquipmentOptions()
      .then((value) => { if (active) setOptions(value) })
      .catch((failure) => { if (active) setError(toMessage(failure)) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    let active = true
    getEquipmentList(query)
      .then((result) => {
        if (!active) return
        setRows(result.items)
        setTotal(result.total)
        setLimit(result.limit)
        setError(null)
      })
      .catch((failure) => {
        if (!active) return
        setRows([])
        setTotal(0)
        setError(toMessage(failure))
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [query])

  if (!hasPermission('EQUIP:read')) return <Navigate to="/" replace />
  const changeQuery = (next: EquipmentSearch) => {
    setLoading(true)
    setError(null)
    setQuery(next)
  }
  const search = (event: FormEvent) => {
    event.preventDefault()
    changeQuery({
      page: 1,
      ...(filters.searchVal.trim() && {
        searchType: filters.searchType,
        searchVal: filters.searchVal.trim(),
      }),
    })
  }
  const nameOf = (
    choices: { value: string; label: string }[],
    id: string,
  ) => choices.find((choice) => choice.value === id)?.label ?? id
  const printRows = rows.map((row) => [
    row.equipmentId,
    row.equipmentName,
    nameOf(options.types, row.typeCode),
    nameOf(options.sites, row.siteId),
    nameOf(options.departments, row.deptId),
    row.maker,
    row.deleteYn === 'Y' ? '삭제' : '사용',
  ])

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">설비 마스터</h1>
        <div className="page-actions">
          <Button
            variant="secondary"
            disabled={loading || Boolean(error)}
            onClick={() => printDocument({
              title: '설비 목록 (현재 페이지)',
              columns: printColumns,
              rows: printRows,
            })}
          >
            인쇄
          </Button>
          <Button
            disabled={!hasPermission('EQUIP:create')}
            onClick={() => navigate('/equipment/new')}
          >
            신규
          </Button>
        </div>
      </div>
      <TypedSearchForm
        options={[{ value: 'equipmentName', label: '설비명' }, { value: 'equipmentId', label: '설비번호' },
          { value: 'typeCode', label: '설비유형' }]}
        searchType={filters.searchType}
        onSearchTypeChange={(value) => setFilters((current) => ({ ...current, searchType: value as SearchType }))}
        search={filters.searchVal}
        onSearchChange={(value) => setFilters((current) => ({ ...current, searchVal: value }))}
        referenceLookup={false} loading={loading} onSubmit={search}
        onReset={() => { setFilters({ ...emptyFilters }); changeQuery({ page: 1 }) }}
        extra={undefined}
      />
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <div className="overflow-x-auto">
        <div className="min-w-[1250px]">
          <DataTable<Equipment>
            rows={loading || error ? [] : rows}
            emptyText={
              loading ? '불러오는 중…' : error ? '조회에 실패했습니다.' : '등록된 설비가 없습니다.'
            }
            gridTemplateColumns="minmax(140px,2fr) minmax(200px,3fr) minmax(90px,1fr) minmax(100px,1fr) minmax(160px,2fr) minmax(140px,2fr) minmax(90px,1fr)"
            columns={[
              {
                key: 'equipmentId',
                label: '설비번호',
                render: (row) => (
                  <Link
                    className="text-blue-700 underline"
                    to={`/equipment/${encodeURIComponent(row.equipmentId)}`}
                  >
                    {row.equipmentId}
                  </Link>
                ),
              },
              { key: 'equipmentName', label: '설비명', render: (row) => row.equipmentName },
              { key: 'typeCode', label: '유형', render: (row) => nameOf(options.types, row.typeCode) },
              { key: 'siteId', label: '사업장', render: (row) => nameOf(options.sites, row.siteId) },
              { key: 'deptId', label: '부서', render: (row) => nameOf(options.departments, row.deptId) },
              { key: 'maker', label: '제조사', render: (row) => row.maker ?? '' },
              { key: 'status', label: '상태', render: (row) => row.deleteYn === 'Y' ? '삭제' : '사용' },
            ]}
          />
        </div>
      </div>
      <Pagination
        page={query.page}
        limit={limit}
        total={total}
        loading={loading}
        error={Boolean(error)}
        onChange={(page) => changeQuery({ ...query, page })}
      />
    </section>
  )
}

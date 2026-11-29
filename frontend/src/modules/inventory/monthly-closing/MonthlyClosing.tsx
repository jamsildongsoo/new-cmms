import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { toMessage } from '@/shared/api/errors'
import { formatDateTime, monthInput, todayDateInput } from '@/shared/lib/format'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { monthlyClosingApi, type Period } from './monthly-closing.api'

function followingMonth(month: string) {
  const next = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(4, 6)), 1))
  return `${next.getUTCFullYear()}${String(next.getUTCMonth() + 1).padStart(2, '0')}`
}

function suggestedMonth(periods: Period[]) {
  const latestClosed = periods.find((period) => period.locked)
  if (latestClosed) return followingMonth(latestClosed.yearMonth)
  return periods.at(-1)?.yearMonth ?? todayDateInput().replaceAll('-', '').slice(0, 6)
}

export function MonthlyClosing() {
  const { hasPermission } = useAuth()
  const [periods, setPeriods] = useState<Period[]>([])
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    monthlyClosingApi.periods()
      .then((rows) => {
        if (!active) return
        setPeriods(rows)
        setSelected(suggestedMonth(rows))
      })
      .catch((failure) => { if (active) setError(toMessage(failure)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function action(value: 'open' | 'close' | 'unlock', month: string) {
    if (busy || !month) return
    if (value !== 'open' && !window.confirm(
      value === 'close'
        ? `${month} 재고 거래를 마감하시겠습니까?`
        : `${month} 마감을 해제하시겠습니까?`,
    )) return
    setBusy(true)
    setError('')
    try {
      await monthlyClosingApi.periodAction(month, value)
      const rows = await monthlyClosingApi.periods()
      setPeriods(rows)
      setSelected(value === 'close' ? suggestedMonth(rows) : month)
    } catch (failure) {
      setError(toMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  if (!hasPermission('MCLOSE:read')) return <Navigate to="/" replace />
  const canUpdate = hasPermission('MCLOSE:update')
  const period = periods.find((row) => row.yearMonth === selected)
  const closed = periods.filter((row) => row.locked)
  const latestClosed = closed[0]?.yearMonth

  return (
    <section className="space-y-4">
      <h1 className="text-lg font-semibold">재고 월 마감</h1>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 md:p-5">
        <h2 className="font-semibold">이번 마감 대상</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1.5 text-sm">
            <span className="block font-medium">마감월</span>
            <Input aria-label="마감월" type="month" required disabled={loading || busy}
              value={selected ? monthInput(selected) : ''}
              onChange={(event) => setSelected(event.target.value.replace('-', ''))} />
          </label>
          <span className="pb-1 text-sm text-slate-600">
            상태: {period ? (period.locked ? '마감' : '개시') : '미개시'}
          </span>
          {canUpdate && !period?.locked && (
            <Button disabled={loading || busy || !selected}
              onClick={() => void action(period ? 'close' : 'open', selected)}>
              {period ? `${selected} 마감` : `${selected} 월 개시`}
            </Button>
          )}
        </div>
        {!closed.length && <p className="text-xs text-slate-600">첫 마감월은 직접 선택할 수 있습니다.</p>}
      </section>
      <section className="rounded-lg border border-slate-200 bg-white p-4 md:p-5">
        <h2 className="mb-3 font-semibold">마감 현황</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="border-b bg-slate-50">
              <th className="p-2">마감월</th><th className="p-2">상태</th>
              <th className="p-2">최종 처리자</th><th className="p-2">처리 시각</th>
              <th className="p-2">작업</th>
            </tr></thead>
            <tbody>
              {closed.map((row) => <tr key={row.yearMonth} className="border-b">
                <td className="p-2">{row.yearMonth}</td>
                <td className="p-2">마감</td>
                <td className="p-2">{row.updatedBy ?? row.createdBy}</td>
                <td className="p-2">{formatDateTime(row.updatedAt ?? row.createdAt)}</td>
                <td className="p-2">{canUpdate && row.yearMonth === latestClosed &&
                  <Button variant="secondary" disabled={busy}
                    onClick={() => void action('unlock', row.yearMonth)}>마감 해제</Button>}</td>
              </tr>)}
              {!closed.length && <tr><td colSpan={5} className="p-4 text-center text-slate-500">마감된 월이 없습니다.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  )
}

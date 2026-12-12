// 모듈·권한 원본: backend/src/common/constants/modules.ts (MODULES), backend/src/common/constants/permissions.ts (MODULE_ACTIONS).
import { ChildEquipmentList, ParentEquipmentSelect } from './EquipmentTree'
import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { AttachmentManager } from '@/modules/attachments'
import { toMessage } from '@/shared/api/errors'
import { useUnsavedChanges } from '@/shared/hooks/useUnsavedChanges'
import { codeName } from '@/shared/lib/codeName'
import { printDocument } from '@/shared/lib/print'
import type { FormMode } from '@/shared/types/form'
import { Button } from '@/shared/ui/Button'
import { Field } from '@/shared/ui/Field'
import { Input } from '@/shared/ui/Input'
import { Select } from '@/shared/ui/Select'
import { Textarea } from '@/shared/ui/Textarea'
import {
  createEquipment,
  deleteEquipment,
  getEquipment,
  getEquipmentOptions,
  updateEquipment,
  type Equipment,
  type EquipmentOptions,
} from './equipment.api'
import { emptyEquipmentForm, equipmentFields, equipmentFieldGroups, equipmentPayload, equipmentToForm, inspectionUnits, type EquipmentForm } from './equipmentForm'

export function EquipmentFormPage({ mode }: { mode: FormMode }) {
  const id = useParams().equipmentId
  return <EquipmentEditor key={`${mode}:${id ?? ''}`} mode={mode} id={id} />
}

function EquipmentEditor({ mode, id }: { mode: FormMode; id?: string }) {
  const navigate = useNavigate()
  const { hasPermission, user } = useAuth()
  const [form, setForm] = useState<EquipmentForm>({ ...emptyEquipmentForm })
  const [savedForm, setSavedForm] = useState(JSON.stringify(emptyEquipmentForm))
  const [record, setRecord] = useState<Equipment | null>(null)
  const [options, setOptions] = useState<EquipmentOptions>({
    sites: [],
    departments: [],
    types: [],
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isReady, setIsReady] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [attachmentBusy, setAttachmentBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const confirmLeave = useUnsavedChanges(JSON.stringify(form) !== savedForm)

  useEffect(() => {
    let active = true
    Promise.all([
      getEquipmentOptions(),
      mode !== 'create' && id ? getEquipment(id) : Promise.resolve(null),
    ])
      .then(([choices, row]) => {
        if (!active) return
        setOptions(choices)
        if (
          mode === 'create' &&
          user?.accessScope !== 'COMPANY_ALL' &&
          user?.siteId &&
          choices.sites.some((site) => site.value === user.siteId)
        ) {
          const initial = { ...emptyEquipmentForm, siteId: user.siteId }
          setForm(initial)
          setSavedForm(JSON.stringify(initial))
        }
        if (row) {
          const loaded = equipmentToForm(row)
          setForm(loaded)
          setSavedForm(JSON.stringify(loaded))
          setRecord(row)
        }
        setIsReady(true)
      })
      .catch((e) => active && setError(toMessage(e)))
      .finally(() => active && setIsLoading(false))
    return () => {
      active = false
    }
  }, [id, mode, user?.accessScope, user?.siteId])

  if (
    !hasPermission(
      mode === 'create'
        ? 'EQUIP:create'
        : mode === 'edit'
          ? 'EQUIP:update'
          : 'EQUIP:read',
    )
  ) {
    return <Navigate to="/equipment" replace />
  }
  const readOnly = mode !== 'create' && !hasPermission('EQUIP:update')
  const busy = isLoading || isSaving || attachmentBusy
  const blocked = busy || !isReady
  const update = (key: keyof EquipmentForm, value: string) =>
    setForm((current) => {
      const next = { ...current, [key]: value }
      if (key === 'siteId' && value !== current.siteId)
        next.parentEquipmentId = ''
      if (!Number(next.inspectionPeriod) || !next.inspectionUnit)
        next.nextInspectionDate = ''
      return next
    })

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (readOnly || blocked) return
    setIsSaving(true)
    setError(null)
    try {
      const payload = equipmentPayload(form)
      const row =
        mode === 'create'
          ? await createEquipment(form.equipmentId.trim(), payload)
          : await updateEquipment(id!, payload)
      const loaded = equipmentToForm(row)
      setForm(loaded)
      setSavedForm(JSON.stringify(loaded))
      setRecord(row)
      if (mode === 'create')
        navigate(`/equipment/${encodeURIComponent(row.equipmentId)}`, {
          replace: true,
        })
    } catch (e) {
      setError(toMessage(e))
    } finally {
      setIsSaving(false)
    }
  }

  const remove = async () => {
    if (
      !id ||
      blocked ||
      !hasPermission('EQUIP:delete') ||
      !window.confirm('이 설비를 삭제하시겠습니까?')
    )
      return
    setIsSaving(true)
    setError(null)
    try {
      await deleteEquipment(id)
      navigate('/equipment')
    } catch (e) {
      setError(toMessage(e))
      setIsSaving(false)
    }
  }

  const renderField = ([key, label]: (typeof equipmentFields)[number]) => {
    const required = [
      'equipmentId',
      'equipmentName',
      'siteId',
      'deptId',
      'typeCode',
    ].includes(key)
    const choices = key.endsWith('Yn')
      ? [
          { value: 'N', label: '아니오' },
          { value: 'Y', label: '예' },
        ]
      : key === 'siteId'
        ? options.sites
        : key === 'deptId'
          ? options.departments
          : key === 'typeCode'
            ? options.types
            : key.endsWith('Unit')
              ? inspectionUnits
              : null
    const disabled =
      readOnly ||
      blocked ||
      (key === 'equipmentId' &&
        (mode !== 'create' || Boolean(form.attachmentId))) ||
      (key === 'nextInspectionDate' &&
        (!Number(form.inspectionPeriod) || !form.inspectionUnit))
    const maxLength = (
      {
        equipmentId: 50,
        equipmentName: 150,
        location: 200,
        maker: 100,
        model: 100,
        serialNo: 100,
      } as Record<string, number>
    )[key]
    return (
      <Field key={key} label={label} required={required}>
        {choices ? (
          <Select
            value={form[key]}
            required={required}
            disabled={disabled}
            onChange={(e) => update(key, e.target.value)}
          >
            <option value="">선택</option>

            {choices.map((c) => (
              <option key={c.value} value={c.value}>
                {codeName(c.value, c.label)}
              </option>
            ))}
          </Select>
        ) : key === 'note' ? (
          <Textarea
            value={form[key]}
            disabled={disabled}
            onChange={(e) => update(key, e.target.value)}
          />
        ) : (
          <Input
            type={
              key.endsWith('Date')
                ? 'date'
                : key.endsWith('Period')
                  ? 'number'
                  : 'text'
            }
            min={key.endsWith('Period') ? 0 : undefined}
            step={key.endsWith('Period') ? 1 : undefined}
            maxLength={maxLength}
            value={form[key]}
            required={required}
            disabled={disabled}
            onChange={(e) => update(key, e.target.value)}
          />
        )}
      </Field>
    )
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold text-slate-900">설비 마스터</h1>
        <div className="page-actions">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              if (confirmLeave()) navigate('/equipment')
            }}
          >
            목록
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={mode === 'create' || blocked}
            onClick={() =>
              printDocument({
                title: '설비 마스터',
                fields: equipmentFields.map(([key, label]) => [
                  label,
                  form[key],
                ]),
              })
            }
          >
            인쇄
          </Button>
          {mode !== 'create' && hasPermission('EQUIP:delete') && (
            <Button
              className="sm:ml-2"
              type="button"
              variant="danger"
              disabled={blocked}
              onClick={() => void remove()}
            >
              삭제
            </Button>
          )}
          {!readOnly && (
            <Button type="submit" form="equipment-form" disabled={blocked}>
              저장
            </Button>
          )}
        </div>
      </div>
      {error && (
        <div
          role="alert"
          className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}
      <form
        id="equipment-form"
        onSubmit={(e) => void save(e)}
        className="document-form space-y-4 rounded-lg border border-slate-200 bg-white p-4 md:p-5"
      >
        {equipmentFieldGroups.map((group) => (
          <section key={group.label} className="space-y-2">
            <h2 className="text-base font-semibold">{group.label}</h2>
            {group.label === '일반정보' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
                  <div className="min-w-0 xl:col-span-3">{equipmentFields.filter(([key]) => key === 'equipmentId').map(renderField)}</div>
                  <div className="min-w-0 xl:col-span-6">{equipmentFields.filter(([key]) => key === 'equipmentName').map(renderField)}</div>
                  <div className="min-w-0 xl:col-span-3">{equipmentFields.filter(([key]) => key === 'typeCode').map(renderField)}</div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
                  {equipmentFields
                    .filter(([key]) =>
                      ['siteId', 'deptId'].includes(key),
                    )
                    .map((field) => <div key={field[0]} className="xl:col-span-3 min-w-0">{renderField(field)}</div>)}
                  <div className="xl:col-span-6 min-w-0">
                    <ParentEquipmentSelect siteId={form.siteId} equipmentId={form.equipmentId}
                      value={form.parentEquipmentId} disabled={readOnly || blocked}
                      onChange={(value) => update('parentEquipmentId', value)} />
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-9 min-w-0">{equipmentFields.filter(([key]) => key === 'location').map(renderField)}</div>
                  <div className="col-span-3 min-w-0">{equipmentFields.filter(([key]) => key === 'installDate').map(renderField)}</div>
                </div>
              </div>
            ) : (
              group.label === '제조사정보' ? (
                <div className="grid grid-cols-12 gap-3">
                  {group.keys.map((key) => {
                    const field = equipmentFields.find(([equipmentName]) => equipmentName === key)
                    return field ? <div key={key} className="col-span-3 min-w-0">{renderField(field)}</div> : null
                  })}
                </div>
              ) : group.label === '운영정보' ? (
                <div className="grid grid-cols-12 gap-3">
                  {(['inspectionDate', 'nextInspectionDate'] as const).map((key) => {
                    const field = equipmentFields.find(([equipmentName]) => equipmentName === key)
                    return field ? <div key={key} className="col-span-3 min-w-0">{renderField(field)}</div> : null
                  })}
                  {(['inspectionPeriod', 'inspectionUnit'] as const).map((key) => {
                    const field = equipmentFields.find(([equipmentName]) => equipmentName === key)
                    return field ? <div key={key} className="col-span-2 min-w-0">{renderField(field)}</div> : null
                  })}
                  <div className="col-span-2" aria-hidden="true" />
                  {(['pmTargetYn', 'permitTargetYn'] as const).map((key) => {
                    const field = equipmentFields.find(([equipmentName]) => equipmentName === key)
                    return field ? <div key={key} className="col-span-3 min-w-0">{renderField(field)}</div> : null
                  })}
                </div>
              ) : group.label === '법정점검' ? (
                <div className="grid grid-cols-12 gap-3">
                  {(['legalInspectionDate', 'legalNextInspectionDate'] as const).map((key) => {
                    const field = equipmentFields.find(([equipmentName]) => equipmentName === key)
                    return field ? <div key={key} className="col-span-3 min-w-0">{renderField(field)}</div> : null
                  })}
                  {(['legalInspectionPeriod', 'legalInspectionUnit'] as const).map((key) => {
                    const field = equipmentFields.find(([equipmentName]) => equipmentName === key)
                    return field ? <div key={key} className="col-span-2 min-w-0">{renderField(field)}</div> : null
                  })}
                  <div className="col-span-2" aria-hidden="true" />
                </div>
              ) : (
                <div className="grid grid-cols-12 gap-3">
                  {group.keys.map((key) => {
                    const field = equipmentFields.find(([equipmentName]) => equipmentName === key)
                    return field ? <div key={key} className="col-span-12 min-w-0">{renderField(field)}</div> : null
                  })}
                </div>
              )
            )}
          </section>
        ))}
      </form>
      <div className="rounded-lg border border-slate-200 bg-white p-4 md:p-5">
        <AttachmentManager
          attachmentId={form.attachmentId}
          refModule="EQUIP"
          refId={form.equipmentId.trim()}
          disabled={
            readOnly ||
            isLoading ||
            isSaving ||
            !isReady ||
            !form.equipmentId.trim()
          }
          onBusyChange={setAttachmentBusy}
          onError={setError}
          onAttachmentIdChange={(attachmentId) =>
            setForm((current) => ({ ...current, attachmentId }))
          }
        />
      </div>
      {record && (
        <ChildEquipmentList
          siteId={record.siteId}
          equipmentId={record.equipmentId}
        />
      )}
      {record && (
        <div className="grid gap-1 text-xs text-slate-500 md:grid-cols-2">
          <span>
            등록자: {record.createdBy} / 등록일시: {record.createdAt}
          </span>
          <span>
            수정자: {record.updatedBy || '-'} / 수정일시:{' '}
            {record.updatedAt || '-'}
          </span>
        </div>
      )}
    </section>
  )
}

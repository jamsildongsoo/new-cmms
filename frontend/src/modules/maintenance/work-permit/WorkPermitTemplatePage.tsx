import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/modules/auth'
import { toMessage } from '@/shared/api/errors'
import { Button } from '@/shared/ui/Button'
import { Field } from '@/shared/ui/Field'
import { Input } from '@/shared/ui/Input'
import { Select } from '@/shared/ui/Select'
import { permitApi, type PermitFieldType, type PermitTemplate } from './permit.api'

export function WorkPermitTemplatePage() {
  const { hasPermission } = useAuth()
  const [templates, setTemplates] = useState<PermitTemplate[]>([])
  const [selected, setSelected] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const current = templates.find((item) => item.permitType === selected)

  useEffect(() => {
    permitApi.templates().then((items) => {
      setTemplates(items)
      setSelected(items[0]?.permitType ?? '')
    }).catch((e) => setError(toMessage(e)))
  }, [])

  if (!hasPermission('PERMIT:read')) return <Navigate to="/" replace />

  const updateCurrent = (next: PermitTemplate) =>
    setTemplates((items) => items.map((item) => item.permitType === next.permitType ? next : item))

  const addSection = () => {
    if (!current) return
    updateCurrent({ ...current, templateJson: { sections: [...current.templateJson.sections, { title: '새 구역', rows: [{ columns: 2, fields: [] }] }] } })
  }

  const updateSectionTitle = (sectionIndex: number, title: string) => {
    if (!current) return
    updateCurrent({ ...current, templateJson: { sections: current.templateJson.sections.map((section, index) => index === sectionIndex ? { ...section, title } : section) } })
  }

  const addRow = (sectionIndex: number) => {
    if (!current) return
    const sections = current.templateJson.sections.map((section, index) =>
      index === sectionIndex ? { ...section, rows: [...section.rows, { columns: 2, fields: [] }] } : section,
    )
    updateCurrent({ ...current, templateJson: { sections } })
  }

  const addField = (sectionIndex: number, rowIndex: number) => {
    if (!current) return
    const sections = current.templateJson.sections.map((section, index) => {
      if (index !== sectionIndex) return section
      return { ...section, rows: section.rows.map((row, index) => index === rowIndex
        ? { ...row, fields: [...row.fields, { key: `field${Date.now()}`, label: '새 항목', type: 'input' as PermitFieldType, required: false, span: 1 }] }
        : row) }
    })
    updateCurrent({ ...current, templateJson: { sections } })
  }

  const updateRow = (sectionIndex: number, rowIndex: number, columns: number) => {
    if (!current) return
    const sections = current.templateJson.sections.map((section, index) => index === sectionIndex
      ? { ...section, rows: section.rows.map((row, index) => index === rowIndex ? { ...row, columns } : row) }
      : section)
    updateCurrent({ ...current, templateJson: { sections } })
  }

  const updateField = (sectionIndex: number, rowIndex: number, fieldIndex: number, patch: Partial<PermitTemplate['templateJson']['sections'][number]['rows'][number]['fields'][number]>) => {
    if (!current) return
    const sections = current.templateJson.sections.map((section, index) => index === sectionIndex
      ? { ...section, rows: section.rows.map((row, index) => index === rowIndex
        ? { ...row, fields: row.fields.map((field, index2) => index2 === fieldIndex ? { ...field, ...patch } : field) }
        : row) }
      : section)
    updateCurrent({ ...current, templateJson: { sections } })
  }

  const save = async () => {
    if (!current || !hasPermission('PERMIT:update')) return
    setSaving(true); setError(null); setMessage(null)
    try { await permitApi.saveTemplate(current); setMessage('양식을 저장했습니다.') }
    catch (e) { setError(toMessage(e)) }
    finally { setSaving(false) }
  }

  return <section className="space-y-4">
    <div className="flex items-center justify-between">
      <div><h1 className="text-lg font-semibold">작업허가 양식관리</h1><p className="text-xs text-slate-500">허가서별 입력 구역과 필드를 관리합니다. 표가 아닌 행·열 그리드입니다.</p></div>
      <Button onClick={() => void save()} disabled={saving || !hasPermission('PERMIT:update')}>{saving ? '저장 중…' : '양식 저장'}</Button>
    </div>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {message && <p className="text-sm text-blue-700">{message}</p>}
    <div className="rounded border border-slate-200 bg-white p-4">
      <Field label="허가서 종류">
        <Select value={selected} onChange={(e) => setSelected(e.target.value)}>
          {templates.map((item) => <option key={item.permitType} value={item.permitType}>{item.permitTypeName}</option>)}
        </Select>
      </Field>
    </div>
    {current && <div className="space-y-3 rounded border border-slate-200 bg-white p-4">
      {current.templateJson.sections.map((section, sectionIndex) => <div key={sectionIndex} className="space-y-3 rounded border border-slate-200 p-3">
        <Input value={section.title} onChange={(e) => updateSectionTitle(sectionIndex, e.target.value)} aria-label="구역명" />
        {section.rows.map((row, rowIndex) => <div key={rowIndex} className="rounded border border-slate-200 p-3">
        <div className="mb-3 flex items-end gap-2">
          <Field label="열 수" className="w-32">
            <Select value={row.columns} onChange={(e) => updateRow(sectionIndex, rowIndex, Number(e.target.value))}>
              {[2, 3, 4].map((value) => <option key={value} value={value}>{value}열</option>)}
            </Select>
          </Field>
          <Button type="button" variant="secondary" onClick={() => addField(sectionIndex, rowIndex)}>필드 추가</Button>
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${row.columns}, minmax(0, 1fr))` }}>
          {row.fields.map((field, fieldIndex) => <div key={field.key} className="space-y-2 rounded bg-slate-50 p-2">
            <Input value={field.label} onChange={(e) => updateField(sectionIndex, rowIndex, fieldIndex, { label: e.target.value })} aria-label="필드명" />
            <Input value={field.key} onChange={(e) => updateField(sectionIndex, rowIndex, fieldIndex, { key: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') })} aria-label="저장키" />
            <Select value={field.type} onChange={(e) => updateField(sectionIndex, rowIndex, fieldIndex, { type: e.target.value as PermitFieldType })}>
              <option value="input">Input</option><option value="textarea">Textarea</option><option value="checkbox">Checkbox</option><option value="date">Date</option><option value="number">Number</option>
            </Select>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={field.required} onChange={(e) => updateField(sectionIndex, rowIndex, fieldIndex, { required: e.target.checked })} /> 필수</label>
          </div>)}
        </div>
      </div>)}
        <Button type="button" variant="secondary" onClick={() => addRow(sectionIndex)}>행 추가</Button>
      </div>)}
      <Button type="button" variant="secondary" onClick={addSection}>구역 추가</Button>
    </div>}
  </section>
}

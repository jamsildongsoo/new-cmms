import { Field } from '@/shared/ui/Field'
import { Input } from '@/shared/ui/Input'
import { Textarea } from '@/shared/ui/Textarea'
import type { PermitTemplate } from './permit.api'

export function PermitTemplateFields({
  template,
  values,
  disabled,
  onChange,
}: {
  template: PermitTemplate | undefined
  values: Record<string, unknown>
  disabled: boolean
  onChange: (key: string, value: unknown) => void
}) {
  if (!template) return null
  return <section className="space-y-3 rounded border border-slate-200 p-3">
    <h3 className="font-semibold">{template.permitTypeName} 입력항목</h3>
    {template.templateJson.sections.map((section) => <div key={section.title} className="space-y-3">
      {section.title && <h4 className="text-sm font-medium">{section.title}</h4>}
      {section.rows.map((row, rowIndex) => <div key={rowIndex} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${row.columns}, minmax(0, 1fr))` }}>
        {row.fields.map((field) => <div key={field.key} style={{ gridColumn: `span ${Math.min(field.span, row.columns)}` }}><Field label={field.label} required={field.required}>
          {field.type === 'checkbox' ? <label className="flex h-8 items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(values[field.key])} disabled={disabled} onChange={(e) => onChange(field.key, e.target.checked)} /> {field.label}</label> : field.type === 'textarea' ? <Textarea required={field.required} disabled={disabled} value={String(values[field.key] ?? '')} onChange={(e) => onChange(field.key, e.target.value)} /> : <Input type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : 'text'} required={field.required} disabled={disabled} value={String(values[field.key] ?? '')} onChange={(e) => onChange(field.key, e.target.value)} />}
        </Field></div>)}
      </div>)}
    </div>)}
  </section>
}

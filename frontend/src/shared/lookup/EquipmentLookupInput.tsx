import { LookupInput, type LookupChoice } from './LookupInput'
import { searchDirectoryEquipment } from './directory.api'
import { useCallback } from 'react'

export function EquipmentLookupInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const search = useCallback(async (query: string): Promise<LookupChoice[]> =>
    (await searchDirectoryEquipment(query)).map((row) => ({
      id: row.equipmentId,
      name: row.name,
      detail: row.siteId,
    })), [])
  return <LookupInput label="설비" value={value} onChange={onChange} search={search} />
}

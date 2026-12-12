import { LookupInput, type LookupChoice } from './LookupInput'
import { searchDirectoryMaterials } from './directory.api'
import { useCallback } from 'react'

export function MaterialLookupInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const search = useCallback(async (query: string): Promise<LookupChoice[]> =>
    (await searchDirectoryMaterials(query)).map((row) => ({ id: row.materialId, displayName: row.materialName })), [])
  return <LookupInput label="자재" value={value} onChange={onChange} search={search} />
}

import { useEffect, useId, useRef, useState } from 'react'
import { toMessage } from '@/shared/api/errors'
import { Input } from '@/shared/ui/Input'

export interface LookupChoice {
  id: string
  displayName: string
  detail?: string
}

interface LookupInputProps {
  label: string
  value: string
  onChange: (value: string) => void
  search: (query: string) => Promise<LookupChoice[]>
}

/** 공통 검색 입력 UI. 대상별 컴포넌트는 검색 API와 표시명만 연결한다. */
export function LookupInput({ label, value, onChange, search }: LookupInputProps) {
  const [results, setResults] = useState<LookupChoice[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [error, setError] = useState('')
  const selectedId = useRef<string | null>(null)
  const listId = useId()

  useEffect(() => {
    const keyword = value.trim()
    if (!keyword || keyword === selectedId.current) return
    let current = true
    const timer = setTimeout(() => {
      search(keyword)
        .then((rows) => {
          if (!current) return
          setResults(rows)
          setActive(-1)
          setOpen(true)
          setError('')
        })
        .catch((failure) => current && setError(toMessage(failure)))
    }, 250)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [search, value])

  const choose = (choice: LookupChoice) => {
    selectedId.current = choice.id
    onChange(choice.id)
    setResults([])
    setOpen(false)
  }

  return (
    <div className="relative">
      <Input
        role="combobox"
        aria-label={`${label} 검색`}
        aria-autocomplete="list"
        aria-expanded={open && Boolean(value.trim()) && results.length > 0}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        placeholder={`${label}명 검색 후 선택 또는 번호 입력`}
        value={value}
        onChange={(event) => {
          selectedId.current = null
          setResults([])
          setOpen(false)
          onChange(event.target.value)
        }}
        onFocus={() => setOpen(Boolean(value.trim()) && results.length > 0)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && results.length) {
            event.preventDefault()
            setOpen(true)
            setActive((index) => Math.min(index + 1, results.length - 1))
          } else if (event.key === 'ArrowUp' && results.length) {
            event.preventDefault()
            setActive((index) => Math.max(index - 1, 0))
          } else if (event.key === 'Enter' && open && active >= 0 && results[active]) {
            event.preventDefault()
            choose(results[active])
          } else if (event.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {open && Boolean(value.trim()) && results.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label={`${label} 후보`}
          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border border-slate-300 bg-white text-xs shadow-lg"
        >
          {results.map((row, index) => (
            <li
              key={row.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={`cursor-pointer px-2 py-1.5 ${index === active ? 'bg-slate-100' : ''}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(row)}
            >
              <span className="font-medium">{row.id} / {row.displayName}</span>
              {row.detail && <span className="ml-2 text-slate-500">사업장 {row.detail}</span>}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}

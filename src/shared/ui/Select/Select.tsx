'use client'

import { useCallback, useId, useRef, useState } from 'react'

import { useDismiss } from '@/shared/hooks/use-dismiss'
import { cn } from '@/shared/lib/cn'
import { Icon } from '@/shared/ui/Icon'

type Option<T extends string> = { value: T; label: string }

type Props<T extends string> = {
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
  /** 스크린 리더용 이름 */
  label: string
  className?: string
}

/**
 * 밑줄형 드롭다운(피그마 상세 검색의 "제목 ▾"). 열면 현재 값을 뺀 나머지 옵션을 아래에 보인다.
 * 네이티브 select 는 옵션 목록 모양을 바꿀 수 없어 버튼 + listbox 로 만든다.
 */
export function Select<T extends string>({ value, options, onChange, label, className }: Props<T>) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const current = options.find((option) => option.value === value)
  useDismiss(
    rootRef,
    open,
    useCallback(() => setOpen(false), []),
  )

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        aria-label={`${label}: ${current?.label ?? ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((prev) => !prev)}
        className="typo-body2-bold border-divider text-fg-primary flex h-9 w-full items-center justify-between border-b px-2"
      >
        {current?.label}
        <Icon name="chevron-down" size={20} className="text-fg-subtitle" />
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="shadow-popover absolute top-full left-0 z-10 w-full bg-white py-1"
        >
          {options
            .filter((option) => option.value !== value)
            .map((option) => (
              <li key={option.value} role="option" aria-selected={false}>
                <button
                  type="button"
                  className="typo-body2 text-fg-subtitle hover:bg-light-gray w-full px-2 py-1.5 text-left"
                  onClick={() => {
                    onChange(option.value)
                    setOpen(false)
                  }}
                >
                  {option.label}
                </button>
              </li>
            ))}
        </ul>
      ) : null}
    </div>
  )
}

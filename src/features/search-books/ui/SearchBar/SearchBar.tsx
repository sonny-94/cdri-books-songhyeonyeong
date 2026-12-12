'use client'

import { useCallback, useId, useRef, useState } from 'react'

import { useDismiss } from '@/shared/hooks/use-dismiss'
import { cn } from '@/shared/lib/cn'
import { Icon } from '@/shared/ui/Icon'

type Props = {
  /** 처음 보일 검색어(URL 의 검색어). 바뀌면 container 가 key 로 새로 그린다. */
  defaultValue: string
  history: readonly string[]
  onSearch: (keyword: string) => void
  onRemoveHistory: (keyword: string) => void
}

/**
 * 전체 검색창(피그마 검색창). Enter 로 검색한다.
 * 포커스가 있고 검색 기록이 있으면 검색창이 아래로 늘어나며 기록을 보인다. 기록을 누르면 그 검색어로 검색하고, X 로 지운다.
 */
export function SearchBar({ defaultValue, history, onSearch, onRemoveHistory }: Props) {
  const [value, setValue] = useState(defaultValue)
  const [focused, setFocused] = useState(false)
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const open = focused && history.length > 0
  useDismiss(
    rootRef,
    focused,
    useCallback(() => setFocused(false), []),
  )

  const submit = (keyword: string) => {
    const trimmed = keyword.trim()
    if (!trimmed) return
    setValue(trimmed)
    setFocused(false)
    onSearch(trimmed)
  }

  return (
    <div ref={rootRef} className="relative h-[50px] w-[480px]">
      <div
        className={cn(
          'bg-light-gray absolute inset-x-0 top-0 z-20',
          open ? 'rounded-3xl pb-4' : 'rounded-pill',
        )}
      >
        <form
          role="search"
          className="flex h-[50px] items-center gap-3 px-2.5"
          onSubmit={(event) => {
            event.preventDefault()
            submit(value)
          }}
        >
          <Icon name="search" size={30} className="text-fg-primary" />
          <input
            type="search"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onFocus={() => setFocused(true)}
            role="combobox"
            placeholder="검색어를 입력하세요"
            aria-label="검색어"
            aria-controls={open ? listId : undefined}
            aria-expanded={open}
            enterKeyHint="search"
            className="typo-caption text-fg-primary placeholder:text-fg-subtitle h-full min-w-0 flex-1 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
          />
        </form>
        {open ? (
          <ul
            id={listId}
            aria-label="최근 검색어"
            className="flex flex-col gap-4 pt-2 pr-6 pl-[51px]"
          >
            {history.map((keyword) => (
              <li key={keyword} className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => submit(keyword)}
                  className="typo-caption text-fg-subtitle hover:text-fg-primary min-w-0 truncate text-left"
                >
                  {keyword}
                </button>
                <button
                  type="button"
                  aria-label={`${keyword} 검색 기록 삭제`}
                  onClick={() => onRemoveHistory(keyword)}
                  className="text-fg-primary"
                >
                  <Icon name="close" size={24} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}

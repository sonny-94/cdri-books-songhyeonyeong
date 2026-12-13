'use client'

import { useId, useRef, useState } from 'react'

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
 * 전체 검색창 + 최근 검색어(피그마 검색창). WAI-ARIA combobox 패턴 — 입력창(combobox)이 목록(listbox)을 연다.
 * - 입력창에 포커스가 있고 기록이 있으면 검색창이 아래로 늘어나며 기록을 보인다. 포커스가 나가거나 Esc 면 닫힌다.
 * - ↑↓ 로 기록을 고르고 Enter 로 그 검색어를 검색한다. 고른 것이 없으면 입력값으로 검색한다.
 * - 기록을 누르면 그 검색어로 검색하고, X 로 지운다.
 * - 입력한 글자가 있으면 오른쪽 X(검색어 지우기)로 입력창만 비운다(검색 결과는 그대로).
 * 포커스는 항상 입력창에 둔다(목록은 aria-activedescendant 로 가리킨다) — 목록을 눌러도 입력창 포커스가 유지되게 mousedown 기본 동작을 막는다.
 */
export function SearchBar({ defaultValue, history, onSearch, onRemoveHistory }: Props) {
  const [value, setValue] = useState(defaultValue)
  const [focused, setFocused] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const open = focused && history.length > 0
  const optionId = (index: number) => `${listId}-${index}`

  const close = () => {
    setFocused(false)
    setActiveIndex(-1)
  }

  const submit = (keyword: string) => {
    const trimmed = keyword.trim()
    if (!trimmed) return
    setValue(trimmed)
    close()
    onSearch(trimmed)
  }

  return (
    <div className="relative h-[50px] max-w-[480px] min-w-0 flex-1">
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
            const picked = history[activeIndex]
            submit(open && picked !== undefined ? picked : value)
          }}
        >
          <Icon name="search" size={30} className="text-fg-primary" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              setActiveIndex(-1)
            }}
            onFocus={() => setFocused(true)}
            onBlur={close}
            onKeyDown={(event) => {
              if (event.key === 'Escape') close()
              if (!open) return
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((index) => (index + 1) % history.length)
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) => (index <= 0 ? history.length - 1 : index - 1))
              }
            }}
            placeholder="검색어 입력"
            aria-label="검색어"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="none"
            aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
            enterKeyHint="search"
            className="typo-caption text-fg-primary placeholder:text-fg-subtitle h-full min-w-0 flex-1 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {value ? (
            <button
              type="button"
              aria-label="검색어 지우기"
              // 누르는 동안 입력창이 포커스를 잃지 않게(잃으면 검색 기록이 닫혔다 열린다)
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setValue('')
                setActiveIndex(-1)
                inputRef.current?.focus()
              }}
              className="text-ui-gray hover:text-fg-secondary shrink-0"
            >
              <Icon name="close" size={20} />
            </button>
          ) : null}
        </form>
        <ul
          id={listId}
          role="listbox"
          aria-label="최근 검색어"
          hidden={!open}
          // 목록을 눌러도 입력창이 포커스를 잃지 않게(잃으면 onBlur 로 목록이 먼저 닫힌다)
          onMouseDown={(event) => event.preventDefault()}
          className="flex flex-col pt-1.5 pr-6 pl-[51px]"
        >
          {history.map((keyword, index) => (
            <li
              key={keyword}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              className={cn(
                'typo-caption flex items-center justify-between gap-4',
                index === activeIndex ? 'text-fg-primary' : 'text-fg-subtitle',
              )}
            >
              {/* 키보드는 입력창의 ↑↓·Enter 가 맡는다 — 목록 안 버튼은 탭 순서에서 뺀다 */}
              <button
                type="button"
                tabIndex={-1}
                onClick={() => submit(keyword)}
                className="hover:text-fg-primary min-w-0 flex-1 truncate py-3 text-left"
              >
                {keyword}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label={`${keyword} 검색 기록 삭제`}
                onClick={() => onRemoveHistory(keyword)}
                className="text-fg-primary"
              >
                <Icon name="close-thin" size={24} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

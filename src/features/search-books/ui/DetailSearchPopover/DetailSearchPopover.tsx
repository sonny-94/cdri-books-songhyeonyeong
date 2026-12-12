'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'

import { useDismiss } from '@/shared/hooks/use-dismiss'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'
import { Select } from '@/shared/ui/Select'

import {
  DETAIL_SEARCH_TARGET_LABELS,
  DETAIL_SEARCH_TARGETS,
  type DetailSearchTarget,
} from '../../model/search-params'

const OPTIONS = DETAIL_SEARCH_TARGETS.map((value) => ({
  value,
  label: DETAIL_SEARCH_TARGET_LABELS[value],
}))

type Props = {
  onSearch: (target: DetailSearchTarget, keyword: string) => void
}

/**
 * 상세 검색(피그마 상세 검색 팝업). "상세검색" 버튼 아래에 팝업을 연다.
 * 검색 조건(제목·저자명·출판사)을 고르고 "검색하기"를 누르면 팝업이 닫히며 그 조건으로 검색한다.
 * 바깥을 누르거나 포커스가 나가거나 Esc·X 로 닫는다.
 */
export function DetailSearchPopover({ onSearch }: Props) {
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState<DetailSearchTarget>('title')
  const [keyword, setKeyword] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const popoverId = useId()

  // 팝업을 열면 바로 입력할 수 있게 검색어 칸으로 포커스를 옮긴다(사용자가 연 팝업이라 예상된 이동이다)
  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  useDismiss(
    rootRef,
    open,
    useCallback(() => setOpen(false), []),
  )

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant="outline"
        size="sm"
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={() => setOpen((prev) => !prev)}
      >
        상세검색
      </Button>
      {open ? (
        <div
          id={popoverId}
          role="dialog"
          aria-label="상세 검색"
          className="rounded-button shadow-popover absolute top-full left-1/2 z-30 mt-4 w-[360px] -translate-x-1/2 bg-white px-6 pt-9 pb-9"
        >
          <button
            type="button"
            aria-label="상세 검색 닫기"
            onClick={() => setOpen(false)}
            className="text-fg-subtitle absolute top-2 right-2"
          >
            <Icon name="close" size={20} />
          </button>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              const trimmed = keyword.trim()
              if (!trimmed) return
              setOpen(false)
              setKeyword('')
              onSearch(target, trimmed)
            }}
          >
            <div className="flex gap-1">
              <Select
                label="검색 조건"
                value={target}
                options={OPTIONS}
                onChange={setTarget}
                className="w-[100px]"
              />
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="검색어 입력"
                aria-label="상세 검색어"
                ref={inputRef}
                className="typo-body2 border-primary text-fg-primary placeholder:text-fg-subtitle h-9 min-w-0 flex-1 border-b px-2 outline-none"
              />
            </div>
            <Button type="submit" size="md" className="w-full">
              검색하기
            </Button>
          </form>
        </div>
      ) : null}
    </div>
  )
}

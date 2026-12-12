'use client'

import { useRef, useState } from 'react'

import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'
import { Popover } from '@/shared/ui/Popover'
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
 * 바깥을 누르거나 Esc·X 로 닫는다(Radix Popover). 열면 검색어 칸으로 포커스가 간다.
 */
export function DetailSearchPopover({ onSearch }: Props) {
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState<DetailSearchTarget>('title')
  const [keyword, setKeyword] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      label="상세 검색"
      initialFocusRef={inputRef}
      className="relative w-[360px] px-6 pt-9 pb-9"
      trigger={
        <Button variant="outline" size="sm">
          상세검색
        </Button>
      }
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
            ref={inputRef}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="검색어 입력"
            aria-label="상세 검색어"
            className="typo-body2 border-primary text-fg-primary placeholder:text-fg-subtitle h-9 min-w-0 flex-1 border-b px-2 outline-none"
          />
        </div>
        <Button type="submit" size="md" className="w-full">
          검색하기
        </Button>
      </form>
    </Popover>
  )
}

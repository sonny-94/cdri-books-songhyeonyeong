'use client'

import { useBookSearch } from './hooks/use-book-search'
import { useSearchHistory } from './hooks/use-search-history'
import { DetailSearchPopover } from './ui/DetailSearchPopover/DetailSearchPopover'
import { SearchBar } from './ui/SearchBar/SearchBar'

/**
 * 검색 영역 container: URL 검색 조건과 검색 기록을 읽어 검색창·상세 검색에 내려 준다.
 * 검색 조건이 바뀌면 key 로 두 컴포넌트를 새로 그린다 — 전체 검색과 상세 검색이 서로의 입력을 초기화한다.
 */
export function SearchBooks() {
  const { keyword, filter, search, detailSearch } = useBookSearch()
  const { history, add, remove } = useSearchHistory()
  const searchKey = `${filter?.target ?? 'all'}:${filter?.query ?? ''}`

  return (
    <div className="flex items-center gap-4">
      <SearchBar
        key={`bar-${searchKey}`}
        defaultValue={keyword}
        history={history}
        onSearch={(next) => {
          add(next)
          void search(next)
        }}
        onRemoveHistory={remove}
      />
      <DetailSearchPopover
        key={`detail-${searchKey}`}
        onSearch={(target, next) => void detailSearch(target, next)}
      />
    </div>
  )
}

'use client'

import { Suspense, useDeferredValue } from 'react'

import { useBookSearch } from '@/features/search-books'
import { EmptyState } from '@/shared/ui/EmptyState'
import { ResultCount } from '@/shared/ui/ResultCount'
import { SectionErrorBoundary } from '@/shared/ui/SectionErrorBoundary'
import { Skeleton } from '@/shared/ui/Skeleton'

import { SearchResultList } from './SearchResultList'

/**
 * 검색 결과 영역 container. URL 검색 조건을 읽어, 검색 전이면 빈 상태를, 검색 후면 결과 목록을 그린다.
 * 검색 조건이 바뀌면 useDeferredValue 로 새 결과가 올 때까지 이전 결과를 보여 준다(스켈레톤으로 깜빡이지 않게).
 */
export function SearchResults() {
  const { filter } = useBookSearch()
  const deferredFilter = useDeferredValue(filter)

  if (!deferredFilter) {
    return (
      <section className="flex flex-col gap-9">
        <ResultCount label="도서 검색 결과" count={0} />
        <EmptyState message="검색된 결과가 없습니다." />
      </section>
    )
  }

  return (
    <SectionErrorBoundary
      key={JSON.stringify(deferredFilter)}
      title="검색 결과를 불러오지 못했습니다"
    >
      <Suspense fallback={<Skeleton label="검색 결과 불러오는 중" lines={5} />}>
        <SearchResultList filter={deferredFilter} />
      </Suspense>
    </SectionErrorBoundary>
  )
}

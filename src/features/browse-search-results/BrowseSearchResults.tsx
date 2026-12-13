'use client'

import { type ReactNode, Suspense, useDeferredValue } from 'react'

import type { Book, BookSearchFilter } from '@/entities/book'
import { EmptyState } from '@/shared/ui/EmptyState'
import { ResultCount } from '@/shared/ui/ResultCount'
import { SectionErrorBoundary } from '@/shared/ui/SectionErrorBoundary'
import { Skeleton } from '@/shared/ui/Skeleton'

import { SearchResultList } from './SearchResultList'

type Props = {
  /** 검색 조건. 검색 전이면 null(빈 상태) */
  filter: BookSearchFilter | null
  /** 줄마다 표지 위에 얹을 행동(찜 버튼). 다른 feature 라서 view 가 넣어 준다 */
  renderAction: (book: Book) => ReactNode
  /** 이어 받은 페이지 수가 바뀌면 알린다(view 가 URL ?page 에 남긴다) */
  onLoadedPagesChange: (count: number) => void
}

/**
 * 검색 결과 영역 container. 검색 전이면 빈 상태를, 검색 후면 결과 목록을 그린다.
 * 검색 조건이 바뀌면 useDeferredValue 로 새 결과가 올 때까지 이전 결과를 보여 준다(스켈레톤으로 깜빡이지 않게).
 */
export function BrowseSearchResults({ filter, renderAction, onLoadedPagesChange }: Props) {
  const deferredFilter = useDeferredValue(filter)

  if (!deferredFilter) {
    return (
      <section className="flex flex-col gap-10">
        <ResultCount label="도서 검색 결과" count={0} />
        <EmptyState message="검색된 결과가 없습니다." />
      </section>
    )
  }

  // Suspense 는 검색이 바뀌어도 그대로 두고, 에러 경계만 검색 조건마다 새로 만든다(실패 화면 초기화).
  // Suspense 까지 새로 만들면 처음 보는 경계라 지연 렌더 중에도 스켈레톤이 바로 보여 이전 결과가 사라진다.
  return (
    <Suspense fallback={<Skeleton label="검색 결과 불러오는 중" lines={5} />}>
      <SectionErrorBoundary
        key={JSON.stringify(deferredFilter)}
        title="검색 결과를 불러오지 못했습니다"
      >
        <SearchResultList
          filter={deferredFilter}
          renderAction={renderAction}
          onLoadedPagesChange={onLoadedPagesChange}
        />
      </SectionErrorBoundary>
    </Suspense>
  )
}

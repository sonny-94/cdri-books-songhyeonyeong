'use client'

import { useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { type ReactNode, useEffect } from 'react'

import {
  type Book,
  BOOK_ROW_HEIGHT,
  bookQueries,
  BookRow,
  type BookSearchFilter,
  mergeBookPages,
} from '@/entities/book'
import { Button } from '@/shared/ui/Button'
import { EmptyState } from '@/shared/ui/EmptyState'
import { InfiniteScrollTrigger } from '@/shared/ui/InfiniteScrollTrigger'
import { ResultCount } from '@/shared/ui/ResultCount'
import { VirtualList } from '@/shared/ui/VirtualList'

/**
 * 검색 결과 목록 container. 10개씩 받고, 목록 끝에 닿으면 다음 페이지를 이어 붙인다(가상 목록).
 * 받은 페이지 수는 onLoadedPagesChange 로 알린다 — view 가 URL(?page)에 남겨, 새로고침하면 서버가 그만큼 다시 그린다.
 */
export function SearchResultList({
  filter,
  renderAction,
  onLoadedPagesChange,
}: {
  filter: BookSearchFilter
  renderAction: (book: Book) => ReactNode
  onLoadedPagesChange: (count: number) => void
}) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } =
    useSuspenseInfiniteQuery(bookQueries.search(filter))
  const pageCount = data.pages.length
  const books = mergeBookPages(data.pages)

  useEffect(() => {
    onLoadedPagesChange(pageCount)
  }, [pageCount, onLoadedPagesChange])
  const totalCount = data.pages[0]?.totalCount ?? 0

  return (
    <section className="flex flex-col gap-10">
      <ResultCount label="도서 검색 결과" count={totalCount} />
      {books.length === 0 ? (
        <EmptyState message="검색된 결과가 없습니다." />
      ) : (
        <div>
          <VirtualList
            items={books}
            getKey={(book) => book.id}
            estimateSize={BOOK_ROW_HEIGHT}
            renderItem={(book) => <BookRow book={book} wishlistSlot={renderAction(book)} />}
          />
          {/* 다음 페이지가 실패하면 자동으로 다시 부르지 않는다(트리거가 화면에 남아 있어 무한 재요청이 된다) */}
          {isFetchNextPageError ? (
            <div role="alert" className="flex flex-col items-center gap-3 py-6">
              <p className="typo-body2 text-fg-secondary">다음 검색 결과를 불러오지 못했습니다</p>
              <Button variant="outline" size="sm" onClick={() => void fetchNextPage()}>
                다시 시도
              </Button>
            </div>
          ) : (
            <InfiniteScrollTrigger
              onReach={() => void fetchNextPage()}
              disabled={!hasNextPage || isFetchingNextPage}
              loading={isFetchingNextPage}
              loadingLabel="다음 검색 결과 불러오는 중"
            />
          )}
        </div>
      )}
    </section>
  )
}

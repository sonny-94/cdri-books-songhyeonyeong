'use client'

import { useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { useEffect } from 'react'

import { BOOK_ROW_HEIGHT, bookQueries, BookRow, type BookSearchFilter } from '@/entities/book'
import { useBookSearch } from '@/features/search-books'
import { WishlistToggle } from '@/features/toggle-wishlist'
import { EmptyState } from '@/shared/ui/EmptyState'
import { InfiniteScrollTrigger } from '@/shared/ui/InfiniteScrollTrigger'
import { ResultCount } from '@/shared/ui/ResultCount'
import { VirtualList } from '@/shared/ui/VirtualList'

/**
 * 검색 결과 목록 container. 10개씩 받고, 목록 끝에 닿으면 다음 페이지를 이어 붙인다(가상 목록).
 * 받은 페이지 수는 URL(?page)에 남겨, 새로고침하면 서버가 그만큼 다시 그리고 스크롤 위치가 돌아온다.
 */
export function SearchResultList({ filter }: { filter: BookSearchFilter }) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useSuspenseInfiniteQuery(
    bookQueries.search(filter),
  )
  const { setLoadedPages } = useBookSearch()
  const pageCount = data.pages.length
  const books = data.pages.flatMap((page) => page.books)

  useEffect(() => {
    void setLoadedPages(pageCount)
  }, [pageCount, setLoadedPages])
  const totalCount = data.pages[0]?.totalCount ?? 0

  return (
    <section className="flex flex-col gap-9">
      <ResultCount label="도서 검색 결과" count={totalCount} />
      {books.length === 0 ? (
        <EmptyState message="검색된 결과가 없습니다." />
      ) : (
        <div>
          <VirtualList
            items={books}
            getKey={(book) => book.id}
            estimateSize={BOOK_ROW_HEIGHT}
            renderItem={(book) => (
              <BookRow book={book} wishlistSlot={<WishlistToggle book={book} />} />
            )}
          />
          <InfiniteScrollTrigger
            onReach={() => void fetchNextPage()}
            disabled={!hasNextPage || isFetchingNextPage}
            loading={isFetchingNextPage}
            loadingLabel="다음 검색 결과 불러오는 중"
          />
        </div>
      )}
    </section>
  )
}

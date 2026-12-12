'use client'

import { useSuspenseInfiniteQuery } from '@tanstack/react-query'

import { bookQueries, BookRow, type BookSearchFilter } from '@/entities/book'
import { WishlistToggle } from '@/features/toggle-wishlist'
import { EmptyState } from '@/shared/ui/EmptyState'
import { InfiniteScrollTrigger } from '@/shared/ui/InfiniteScrollTrigger'
import { ResultCount } from '@/shared/ui/ResultCount'

/** 검색 결과 목록 container. 10개씩 받고, 목록 끝에 닿으면 다음 페이지를 이어 붙인다. */
export function SearchResultList({ filter }: { filter: BookSearchFilter }) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useSuspenseInfiniteQuery(
    bookQueries.search(filter),
  )
  const books = data.pages.flatMap((page) => page.books)
  const totalCount = data.pages[0]?.totalCount ?? 0

  return (
    <section className="flex flex-col gap-9">
      <ResultCount label="도서 검색 결과" count={totalCount} />
      {books.length === 0 ? (
        <EmptyState message="검색된 결과가 없습니다." />
      ) : (
        <div>
          <ul>
            {books.map((book) => (
              <li key={book.id}>
                <BookRow book={book} wishlistSlot={<WishlistToggle book={book} />} />
              </li>
            ))}
          </ul>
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

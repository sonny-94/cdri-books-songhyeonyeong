'use client'

import { parseAsInteger, useQueryState } from 'nuqs'
import type { ReactNode } from 'react'

import { type Book, BOOK_ROW_HEIGHT, BookRow, wishlistStore } from '@/entities/book'
import { useStorageStore } from '@/shared/hooks/use-storage-store'
import { EmptyState } from '@/shared/ui/EmptyState'
import { InfiniteScrollTrigger } from '@/shared/ui/InfiniteScrollTrigger'
import { ResultCount } from '@/shared/ui/ResultCount'
import { VirtualList } from '@/shared/ui/VirtualList'

/** 한 번에 그리는 개수(피그마: 페이지당 10개) */
const PAGE_SIZE = 10

/**
 * 찜한 책 목록 container. 찜한 시점의 데이터(localStorage)를 그대로 보여 주고, 10개씩 이어 그린다.
 * 찜 버튼은 다른 feature 라서 view 가 renderAction 으로 넣어 준다. 하트를 다시 누르면 목록에서 빠진다. 그린 페이지 수는 URL(?page)에 남겨 새로고침해도 같은 만큼 그린다(스크롤 위치 복원).
 */
export function BrowseWishlist({ renderAction }: { renderAction: (book: Book) => ReactNode }) {
  const wishlist = useStorageStore(wishlistStore)
  const [page, setPage] = useQueryState(
    'page',
    parseAsInteger.withDefault(1).withOptions({ history: 'replace' }),
  )
  const visibleCount = page * PAGE_SIZE
  const visible = wishlist.slice(0, visibleCount)

  return (
    <section className="flex flex-col gap-10">
      <ResultCount label="찜한 책" count={wishlist.length} />
      {wishlist.length === 0 ? (
        <EmptyState message="찜한 책이 없습니다." />
      ) : (
        <div>
          <VirtualList
            items={visible}
            getKey={(book) => book.id}
            estimateSize={BOOK_ROW_HEIGHT}
            renderItem={(book) => <BookRow book={book} wishlistSlot={renderAction(book)} />}
          />
          <InfiniteScrollTrigger
            onReach={() => void setPage((current) => current + 1)}
            disabled={visibleCount >= wishlist.length}
          />
        </div>
      )}
    </section>
  )
}

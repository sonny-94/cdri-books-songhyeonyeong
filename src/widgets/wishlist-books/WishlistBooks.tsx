'use client'

import { useState } from 'react'

import { BookRow, wishlistStore } from '@/entities/book'
import { WishlistToggle } from '@/features/toggle-wishlist'
import { useStorageStore } from '@/shared/hooks/use-storage-store'
import { EmptyState } from '@/shared/ui/EmptyState'
import { InfiniteScrollTrigger } from '@/shared/ui/InfiniteScrollTrigger'
import { ResultCount } from '@/shared/ui/ResultCount'

/** 한 번에 그리는 개수(피그마: 페이지당 10개) */
const PAGE_SIZE = 10

/**
 * 찜한 책 목록 container. 찜한 시점의 데이터(localStorage)를 그대로 보여 주고, 10개씩 이어 그린다.
 * 하트를 다시 누르면 목록에서 빠진다.
 */
export function WishlistBooks() {
  const wishlist = useStorageStore(wishlistStore)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const visible = wishlist.slice(0, visibleCount)

  return (
    <section className="flex flex-col gap-9">
      <ResultCount label="찜한 책" count={wishlist.length} />
      {wishlist.length === 0 ? (
        <EmptyState message="찜한 책이 없습니다." />
      ) : (
        <div>
          <ul>
            {visible.map((book) => (
              <li key={book.id}>
                <BookRow book={book} wishlistSlot={<WishlistToggle book={book} />} />
              </li>
            ))}
          </ul>
          <InfiniteScrollTrigger
            onReach={() => setVisibleCount((count) => count + PAGE_SIZE)}
            disabled={visibleCount >= wishlist.length}
          />
        </div>
      )}
    </section>
  )
}

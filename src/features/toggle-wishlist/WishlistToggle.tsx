'use client'

import { type Book, isWishlisted, toggleWishlist, wishlistStore } from '@/entities/book'
import { useStorageStore } from '@/shared/hooks/use-storage-store'

import { HeartButton } from './ui/HeartButton/HeartButton'

/** 책 한 권을 찜하거나 해제한다. 찜한 시점의 책 데이터를 그대로 저장한다. */
export function WishlistToggle({ book }: { book: Book }) {
  const wishlist = useStorageStore(wishlistStore)
  return (
    <HeartButton
      label={book.title}
      pressed={isWishlisted(wishlist, book.id)}
      onToggle={() => wishlistStore.set((prev) => toggleWishlist(prev, book))}
    />
  )
}

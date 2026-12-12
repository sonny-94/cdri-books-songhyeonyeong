import { z } from 'zod'

import { createStorageStore } from '@/shared/lib/storage-store'

import { type Book, bookSchema } from './book'

/**
 * 찜한 책. 찜한 시점의 책 데이터를 그대로 저장한다(피그마: API 결과와 달라질 수 있음).
 * 브라우저를 다시 켜도 유지되도록 localStorage 에 둔다. 최근에 찜한 책이 앞에 온다.
 */
export const wishlistStore = createStorageStore({
  key: 'cdri-books:wishlist',
  schema: z.array(bookSchema),
  fallback: [] as Book[],
})

export function isWishlisted(wishlist: readonly Book[], id: string): boolean {
  return wishlist.some((book) => book.id === id)
}

/** 찜 목록에 있으면 빼고, 없으면 맨 앞에 넣은 새 배열 */
export function toggleWishlist(wishlist: readonly Book[], book: Book): Book[] {
  return isWishlisted(wishlist, book.id)
    ? wishlist.filter((item) => item.id !== book.id)
    : [book, ...wishlist]
}

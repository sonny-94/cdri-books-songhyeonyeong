import type { Metadata } from 'next'

import { WishlistView } from '@/views/wishlist'

export const metadata: Metadata = { title: '내가 찜한 책 | CERTICOS BOOKS' }

export default function WishlistPage() {
  return <WishlistView />
}

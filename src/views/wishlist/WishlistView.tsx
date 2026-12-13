'use client'

import { BrowseWishlistClientOnly } from '@/features/browse-wishlist'
import { WishlistToggle } from '@/features/toggle-wishlist'
import { SectionErrorBoundary } from '@/shared/ui/SectionErrorBoundary'

/** 내가 찜한 책 화면. 찜 목록(browse-wishlist)에 찜 버튼(toggle-wishlist)을 끼운다. */
export function WishlistView() {
  return (
    <main className="content-container mt-20 flex flex-col gap-6 pb-20">
      <h2 className="typo-title2 text-fg-primary">내가 찜한 책</h2>
      <SectionErrorBoundary title="찜한 책을 불러오지 못했습니다">
        <BrowseWishlistClientOnly renderAction={(book) => <WishlistToggle book={book} />} />
      </SectionErrorBoundary>
    </main>
  )
}

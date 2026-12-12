import { SectionErrorBoundary } from '@/shared/ui/SectionErrorBoundary'
import { AppHeader } from '@/widgets/app-header'
import { WishlistBooksClientOnly } from '@/widgets/wishlist-books'

/** 내가 찜한 책 화면. 목록은 브라우저 저장소에 있어 브라우저가 그린다. */
export function WishlistView() {
  return (
    <>
      <AppHeader />
      <main className="content-container mt-20 flex flex-col gap-6 pb-20">
        <h2 className="typo-title2 text-fg-primary">내가 찜한 책</h2>
        <SectionErrorBoundary title="찜한 책을 불러오지 못했습니다">
          <WishlistBooksClientOnly />
        </SectionErrorBoundary>
      </main>
    </>
  )
}

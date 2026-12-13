'use client'

import { BrowseSearchResults } from '@/features/browse-search-results'
import { SearchBooks, useBookSearch } from '@/features/search-books'
import { WishlistToggle } from '@/features/toggle-wishlist'
import { SectionErrorBoundary } from '@/shared/ui/SectionErrorBoundary'

/**
 * 도서 검색 화면. 검색(search-books)과 결과 목록(browse-search-results)을 조립하고, 줄마다 찜 버튼(toggle-wishlist)을 끼운다.
 * feature 끼리는 서로 import 하지 않는다 — 검색 조건·찜 버튼·페이지 수 기록은 이 view 가 이어 준다.
 * 서버에서 받은 첫 페이지는 app/page.tsx 가 HydrationBoundary 로 넘겨 준다.
 */
export function BookSearchView() {
  const { filter, setLoadedPages } = useBookSearch()

  return (
    <main className="content-container mt-20 flex flex-col pb-20">
      <h2 className="typo-title2 text-fg-primary mb-7">도서 검색</h2>
      <SearchBooks />
      <div className="mt-7">
        <SectionErrorBoundary title="검색 결과를 불러오지 못했습니다">
          <BrowseSearchResults
            filter={filter}
            onLoadedPagesChange={setLoadedPages}
            renderAction={(book) => <WishlistToggle book={book} />}
          />
        </SectionErrorBoundary>
      </div>
    </main>
  )
}

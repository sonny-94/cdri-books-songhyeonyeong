import { Suspense } from 'react'

import { SearchBooks } from '@/features/search-books'
import { SectionErrorBoundary } from '@/shared/ui/SectionErrorBoundary'
import { AppHeader } from '@/widgets/app-header'
import { SearchResultsClientOnly } from '@/widgets/search-results'

/**
 * 도서 검색 화면. 껍데기(헤더·제목·검색창)는 서버가 바로 그리고, 결과 영역은 브라우저가 카카오 API 로 받는다.
 * 검색 조건은 URL(?q, ?target)에 있어 새로고침·뒤로 가기에서도 같은 결과를 보인다.
 */
export function BookSearchView() {
  return (
    <>
      <AppHeader />
      <main className="content-container mt-20 flex flex-col pb-20">
        <h2 className="typo-title2 text-fg-primary mb-4">도서 검색</h2>
        {/* 검색창은 URL(useSearchParams)을 읽는다 — 정적 렌더에서 그 부분만 클라이언트로 넘긴다 */}
        <Suspense fallback={<div className="h-[50px]" />}>
          <SearchBooks />
        </Suspense>
        <div className="mt-6">
          <SectionErrorBoundary title="검색 결과를 불러오지 못했습니다">
            <SearchResultsClientOnly />
          </SectionErrorBoundary>
        </div>
      </main>
    </>
  )
}

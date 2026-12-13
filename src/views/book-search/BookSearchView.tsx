import { dehydrate, HydrationBoundary } from '@tanstack/react-query'

import { bookQueries } from '@/entities/book'
import { parseBookSearchParams, SearchBooks, toBookSearchFilter } from '@/features/search-books'
import { getServerKakaoApi } from '@/server/kakao-api'
import { getQueryClient } from '@/shared/query'
import { SectionErrorBoundary } from '@/shared/ui/SectionErrorBoundary'
import { AppHeader } from '@/widgets/app-header'
import { SearchResults } from '@/widgets/search-results'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/**
 * 도서 검색 화면. 검색 조건은 URL(?q, ?target)에, 이어 받은 페이지 수는 ?page 에 있다.
 * 검색어가 있으면 첫 페이지부터 ?page 만큼을 서버가 카카오로 직접 받아 HTML 에 넣는다 — 새로고침·공유 링크에서 결과가 바로 보이고,
 * 목록 높이가 그대로라 새로고침하면 브라우저가 스크롤 위치를 되살린다.
 * 브라우저는 HydrationBoundary 로 그 데이터를 이어받고, 다음 페이지·새 검색은 프록시(/api/proxy/kakao)로 받는다.
 * 서버가 받지 못하면 에러를 던져 app/error.tsx 가 보여 준다.
 */
export async function BookSearchView({ searchParams }: Props) {
  const params = await parseBookSearchParams(searchParams)
  const filter = toBookSearchFilter(params)
  const queryClient = getQueryClient()
  if (filter) {
    // 실패하면 던진다 → app/error.tsx
    await queryClient.fetchInfiniteQuery({
      ...bookQueries.search(filter, getServerKakaoApi()),
      pages: params.page ?? 1,
    })
  }

  return (
    <>
      <AppHeader />
      <main className="content-container mt-20 flex flex-col pb-20">
        <h2 className="typo-title2 text-fg-primary mb-4">도서 검색</h2>
        <SearchBooks />
        <div className="mt-6">
          <SectionErrorBoundary title="검색 결과를 불러오지 못했습니다">
            <HydrationBoundary state={dehydrate(queryClient)}>
              <SearchResults />
            </HydrationBoundary>
          </SectionErrorBoundary>
        </div>
      </main>
    </>
  )
}

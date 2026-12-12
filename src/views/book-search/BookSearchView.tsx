import { dehydrate, HydrationBoundary } from '@tanstack/react-query'

import { parseBookSearchParams, SearchBooks, toBookSearchFilter } from '@/features/search-books'
import { getQueryClient } from '@/shared/query'
import { SectionErrorBoundary } from '@/shared/ui/SectionErrorBoundary'
import { AppHeader } from '@/widgets/app-header'
import { SearchResults, SearchResultsClientOnly } from '@/widgets/search-results'

import { prefetchFirstPage } from './prefetch-first-page'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/**
 * 도서 검색 화면. 검색 조건은 URL(?q, ?target)에 있다.
 * 검색어가 있으면 첫 페이지(10건)를 서버가 카카오로 직접 받아 HTML 에 넣는다 — 새로고침·공유 링크에서 결과가 바로 보인다.
 * 브라우저는 HydrationBoundary 로 그 데이터를 이어받고, 다음 페이지·새 검색은 프록시(/api/proxy/kakao)로 받는다.
 * 서버가 받지 못하면 결과 영역만 브라우저에서 처음 그린다(SearchResultsClientOnly).
 */
export async function BookSearchView({ searchParams }: Props) {
  const filter = toBookSearchFilter(await parseBookSearchParams(searchParams))
  const queryClient = getQueryClient()
  const renderOnServer = filter ? await prefetchFirstPage(queryClient, filter) : true

  return (
    <>
      <AppHeader />
      <main className="content-container mt-20 flex flex-col pb-20">
        <h2 className="typo-title2 text-fg-primary mb-4">도서 검색</h2>
        <SearchBooks />
        <div className="mt-6">
          <SectionErrorBoundary title="검색 결과를 불러오지 못했습니다">
            {renderOnServer ? (
              <HydrationBoundary state={dehydrate(queryClient)}>
                <SearchResults />
              </HydrationBoundary>
            ) : (
              <SearchResultsClientOnly />
            )}
          </SectionErrorBoundary>
        </div>
      </main>
    </>
  )
}

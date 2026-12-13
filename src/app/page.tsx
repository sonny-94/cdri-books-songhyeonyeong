import { dehydrate, HydrationBoundary } from '@tanstack/react-query'

import { bookQueries } from '@/entities/book'
import { parseBookSearchParams, toBookSearchFilter } from '@/features/search-books'
import { getServerKakaoApi } from '@/shared/axios/kakao-server-axios'
import { getQueryClient } from '@/shared/query'
import { BookSearchView } from '@/views/book-search'

/**
 * 도서 검색 페이지(서버). 검색 조건은 URL(?q, ?target)에, 이어 받은 페이지 수는 ?page 에 있다.
 * 검색어가 있으면 첫 페이지부터 ?page 만큼을 서버가 카카오로 직접 받아 HTML 에 넣는다 — 새로고침·공유 링크에서
 * 결과가 바로 보이고, 목록 높이가 그대로라 보던 줄로 돌아갈 수 있다.
 * 브라우저는 HydrationBoundary 로 그 데이터를 이어받고, 다음 페이지·새 검색은 프록시(/api/kakao)로 받는다.
 * 서버가 받지 못하면 에러를 던져 app/error.tsx 가 보여 준다.
 */
export default async function BookSearchPage({ searchParams }: PageProps<'/'>) {
  const params = await parseBookSearchParams(searchParams)
  const filter = toBookSearchFilter(params)
  const queryClient = getQueryClient()
  if (filter) {
    await queryClient.fetchInfiniteQuery({
      ...bookQueries.search(filter, getServerKakaoApi()),
      pages: params.page ?? 1,
    })
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <BookSearchView />
    </HydrationBoundary>
  )
}

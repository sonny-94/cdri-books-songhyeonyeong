import 'server-only'

import type { QueryClient } from '@tanstack/react-query'

import { bookQueries, type BookSearchFilter } from '@/entities/book'
import { getServerKakaoApi } from '@/server/kakao-api'
import { logError, logger } from '@/shared/log'

const log = logger.child('book-search')

/**
 * 검색 결과 첫 페이지를 서버에서 카카오로 직접 받아 queryClient 에 넣는다(브라우저 프록시와 같은 쿼리 키).
 * 성공하면 true — 결과 영역을 서버에서 그리고 브라우저가 이어받는다.
 * 실패하면 false — 실패한 쿼리는 지우고, 결과 영역은 브라우저가 프록시로 다시 받는다(그 실패는 브라우저의 에러 경계가 보여 준다).
 */
export async function prefetchFirstPage(
  queryClient: QueryClient,
  filter: BookSearchFilter,
): Promise<boolean> {
  const options = bookQueries.search(filter, getServerKakaoApi())
  await queryClient.prefetchInfiniteQuery(options)
  const state = queryClient.getQueryState(options.queryKey)
  if (state?.status === 'success') return true
  logError(log, 'first page prefetch failed', state?.error, { target: filter.target ?? 'all' })
  queryClient.removeQueries({ queryKey: options.queryKey, exact: true })
  return false
}

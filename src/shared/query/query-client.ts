import { isServer, QueryClient } from '@tanstack/react-query'
import { cache } from 'react'

import { classifyError } from '@/shared/error'

/**
 * QueryClient 기본값.
 * - staleTime: 같은 검색어로 돌아왔을 때(뒤로 가기·재검색) 1분 동안은 다시 받지 않고 캐시를 보여 준다.
 * - refetchOnWindowFocus: 검색 결과는 탭을 오갈 때 바뀌지 않는다. 다시 받지 않는다.
 * - retry: 다시 보내서 나아질 수 있는 실패(network/timeout/server)만 1회. 400·401 같은 실패는 바로 에러 경계로.
 */
function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => failureCount < 1 && classifyError(error).retryable,
      },
    },
  })
}

const getServerQueryClient = cache(createQueryClient)
let browserClient: QueryClient | undefined

/**
 * 서버 렌더에서는 요청마다 하나(React cache — 요청 간에 캐시가 섞이지 않는다), 브라우저는 탭마다 하나(모듈 싱글턴).
 * 브라우저 쪽을 컴포넌트 state 로 만들면 Suspense 가 첫 렌더를 버릴 때 클라이언트가 새로 생겨 캐시를 잃는다.
 */
export function getQueryClient(): QueryClient {
  return isServer ? getServerQueryClient() : (browserClient ??= createQueryClient())
}

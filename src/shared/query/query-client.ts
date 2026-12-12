import {
  defaultShouldDehydrateQuery,
  isServer,
  MutationCache,
  QueryClient,
} from '@tanstack/react-query'
import { cache } from 'react'

import { classifyError } from '@/shared/error'
import { logError, logger } from '@/shared/log'
import { toast } from '@/shared/ui/Toaster'

const log = logger.child('query')

/**
 * QueryClient 기본값.
 * - staleTime: 서버가 prefetch 해 넘긴 데이터를 hydrate 직후 브라우저가 다시 받지 않게.
 * - dehydrate: 진행 중(pending)인 쿼리도 넘긴다 — 서버는 prefetch 를 기다리지 않고 시작만 하고,
 *   클라이언트의 useSuspenseQuery 가 그 요청(promise)을 이어받는다(스트리밍 SSR).
 *   실패한 요청의 에러는 TanStack 기본대로 가린다(서버 에러 내용을 브라우저로 보내지 않는다) — docs/data-flow.md §5.
 * - retry: 다시 보내서 나아질 수 있는 실패(network/timeout/server)만 1회.
 * - mutation 실패는 여기 한 곳에서 로그 + 토스트. 각 mutation 은 롤백만 책임진다.
 *   (화면마다 토스트를 따로 띄우면 같은 실패에 토스트가 두 번 뜨거나 문구가 제각각이 된다.)
 */
function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => failureCount < 1 && classifyError(error).retryable,
      },
      dehydrate: {
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) || query.state.status === 'pending',
      },
    },
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        logError(log, 'mutation failed', error, {
          mutationKey: JSON.stringify(mutation.options.mutationKey ?? null),
        })
        toast(classifyError(error).message)
      },
    }),
  })
}

const getServerQueryClient = cache(createQueryClient)
let browserClient: QueryClient | undefined

/**
 * 서버는 요청마다 하나(React cache — 요청 간에 캐시가 섞이지 않는다), 브라우저는 탭마다 하나(모듈 싱글턴).
 * 브라우저 쪽을 컴포넌트 state 로 만들면 Suspense 가 첫 렌더를 버릴 때 클라이언트가 새로 생겨 캐시를 잃는다.
 */
export function getQueryClient(): QueryClient {
  return isServer ? getServerQueryClient() : (browserClient ??= createQueryClient())
}

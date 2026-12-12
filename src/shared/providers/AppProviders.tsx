'use client'

import { QueryClientProvider } from '@tanstack/react-query'
import { NuqsAdapter } from 'nuqs/adapters/next/app'
import type { ReactNode } from 'react'

import { getQueryClient } from '@/shared/query'

/**
 * 앱 전역 provider. root layout 에서 한 번만 쓴다.
 * QueryClient 는 getQueryClient() — 서버 렌더에서는 요청마다 새로, 브라우저에서는 탭마다 하나.
 * NuqsAdapter 는 URL 검색 조건(?q, ?target)을 Next 라우터와 맞춰 읽고 쓴다.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  const queryClient = getQueryClient()
  return (
    <QueryClientProvider client={queryClient}>
      <NuqsAdapter>{children}</NuqsAdapter>
    </QueryClientProvider>
  )
}

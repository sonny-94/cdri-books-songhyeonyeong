'use client'

import dynamic from 'next/dynamic'

import { Skeleton } from '@/shared/ui/Skeleton'

/**
 * 서버가 첫 페이지를 받지 못했을 때의 결과 영역. 서버 렌더를 건너뛰고 브라우저가 프록시로 처음 받는다
 * — 서버 렌더 중에는 브라우저 인스턴스(kakaoAxios)를 쓸 수 없으므로 next/dynamic(ssr: false)로 나눈다.
 */
export const SearchResultsClientOnly = dynamic(
  () => import('./SearchResults').then((m) => m.SearchResults),
  {
    ssr: false,
    loading: () => <Skeleton label="검색 결과 불러오는 중" lines={5} />,
  },
)

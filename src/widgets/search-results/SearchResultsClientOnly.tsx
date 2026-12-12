'use client'

import dynamic from 'next/dynamic'

import { Skeleton } from '@/shared/ui/Skeleton'

/**
 * 카카오 API 는 브라우저에서만 부른다(REST API 키는 프록시만 다룬다). 그래서 이 영역은 서버 렌더를 건너뛰고 브라우저에서 처음 그린다.
 * Next 의 공개 API(next/dynamic, ssr: false)를 쓴다 — useIsClient 같은 렌더 게이트로 흉내 내지 않는다.
 */
export const SearchResultsClientOnly = dynamic(
  () => import('./SearchResults').then((m) => m.SearchResults),
  {
    ssr: false,
    loading: () => <Skeleton label="검색 결과 불러오는 중" lines={5} />,
  },
)

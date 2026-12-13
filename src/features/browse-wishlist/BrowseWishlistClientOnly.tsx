'use client'

import dynamic from 'next/dynamic'

import { Skeleton } from '@/shared/ui/Skeleton'

/**
 * 찜 목록은 브라우저 저장소(localStorage)에만 있다. 서버는 알 수 없으므로 서버 렌더를 건너뛰고 브라우저에서 처음 그린다
 * — 서버가 빈 목록을 그렸다가 바뀌는 깜빡임("찜한 책이 없습니다" → 목록)을 없앤다.
 */
export const BrowseWishlistClientOnly = dynamic(
  () => import('./BrowseWishlist').then((m) => m.BrowseWishlist),
  {
    ssr: false,
    loading: () => <Skeleton label="찜한 책 불러오는 중" lines={5} />,
  },
)

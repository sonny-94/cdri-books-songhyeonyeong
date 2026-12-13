import { z } from 'zod'

import { createStorageStore } from '@/shared/lib/storage-store'

/**
 * 마지막 검색 주소(`/?q=…&target=…&page=…`). 찜 목록 탭에 갔다가 헤더의 "도서 검색"으로 돌아올 때 검색을 이어 보이려고 기억한다.
 * sessionStorage 라 같은 탭에서는 새로고침해도 남고, 탭을 닫으면 사라진다. 앱 안 주소(`/` 로 시작)만 받는다.
 */
export const lastSearchStore = createStorageStore({
  key: 'cdri-books:last-search',
  schema: z.string().startsWith('/'),
  fallback: '/',
  area: 'session',
})

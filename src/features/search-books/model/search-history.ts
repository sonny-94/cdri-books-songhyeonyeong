import { z } from 'zod'

import { createStorageStore } from '@/shared/lib/storage-store'

/** 검색 기록은 최대 8개. 넘치면 오래된 것부터 지운다(피그마 검색창). */
export const SEARCH_HISTORY_LIMIT = 8

/** 브라우저를 다시 켜도 유지되도록 localStorage 에 둔다. 최근 검색어가 앞에 온다. */
export const searchHistoryStore = createStorageStore({
  key: 'cdri-books:search-history',
  schema: z.array(z.string()),
  fallback: [] as string[],
})

/** 검색어를 맨 앞에 넣은 새 기록. 이미 있으면 앞으로 옮기고(중복 없음), 8개를 넘으면 가장 오래된 것을 버린다. */
export function addSearchHistory(history: readonly string[], keyword: string): string[] {
  const trimmed = keyword.trim()
  if (!trimmed) return [...history]
  return [trimmed, ...history.filter((item) => item !== trimmed)].slice(0, SEARCH_HISTORY_LIMIT)
}

export function removeSearchHistory(history: readonly string[], keyword: string): string[] {
  return history.filter((item) => item !== keyword)
}

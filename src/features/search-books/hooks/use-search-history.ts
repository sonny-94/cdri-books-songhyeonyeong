'use client'

import { useStorageStore } from '@/shared/hooks/use-storage-store'

import { addSearchHistory, removeSearchHistory, searchHistoryStore } from '../model/search-history'

/** 검색 기록 읽기·추가·삭제. 저장 정책(최대 8개, 중복 없음)은 model 의 순수 함수가 정한다. */
export function useSearchHistory() {
  const history = useStorageStore(searchHistoryStore)
  return {
    history,
    add: (keyword: string) => searchHistoryStore.set((prev) => addSearchHistory(prev, keyword)),
    remove: (keyword: string) =>
      searchHistoryStore.set((prev) => removeSearchHistory(prev, keyword)),
  }
}

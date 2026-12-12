'use client'

import { useSyncExternalStore } from 'react'

import type { StorageStore } from '@/shared/lib/storage-store'

/** StorageStore 를 구독한다. 서버 렌더와 hydrate 첫 렌더는 fallback 으로 그리고, 그 뒤 저장값으로 바뀐다. */
export function useStorageStore<T>(store: StorageStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, () => store.fallback)
}

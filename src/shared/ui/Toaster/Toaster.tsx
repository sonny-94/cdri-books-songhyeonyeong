'use client'

import { useSyncExternalStore } from 'react'

import { getToasts, subscribeToasts, type ToastItem } from './toast-store'

const EMPTY: ToastItem[] = []

/** 최소 토스트 표시. 라이브러리를 들이기 전 단계의 자리 표시다(상태는 toast-store.ts). */
export function Toaster() {
  const current = useSyncExternalStore(subscribeToasts, getToasts, () => EMPTY)
  return (
    <div aria-live="polite" className="fixed right-4 bottom-4 flex flex-col gap-2">
      {current.map((item) => (
        <div
          key={item.id}
          role="status"
          className="rounded bg-neutral-900 px-4 py-2 text-sm text-white shadow"
        >
          {item.message}
        </div>
      ))}
    </div>
  )
}

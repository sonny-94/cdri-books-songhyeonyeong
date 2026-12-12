/**
 * 토스트 상태. 컴포넌트(Toaster.tsx)와 분리한 이유: .tsx 는 컴포넌트만 export 한다(Fast Refresh).
 * 디자인 시스템을 붙이면 이 파일과 Toaster.tsx 만 바꾸고 toast() 시그니처는 유지한다.
 */
export type ToastItem = { id: number; message: string }

let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()
const notifyToastListeners = () => listeners.forEach((l) => l())

export function toast(message: string, durationMs = 4000) {
  const id = nextId++
  items = [...items, { id, message }]
  notifyToastListeners()
  setTimeout(() => {
    items = items.filter((i) => i.id !== id)
    notifyToastListeners()
  }, durationMs)
}

export const subscribeToasts = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getToasts = () => items

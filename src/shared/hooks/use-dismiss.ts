'use client'

import { type RefObject, useEffect } from 'react'

/**
 * 열린 팝업·드롭다운을 닫는 공통 규칙: 바깥을 누르거나, 포커스가 바깥으로 나가거나, Esc 를 누르면 onDismiss.
 * 열려 있을 때만 document 에 리스너를 단다.
 */
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onDismiss: () => void,
) {
  useEffect(() => {
    if (!open) return
    const isOutside = (target: EventTarget | null) =>
      target instanceof Node && !ref.current?.contains(target)
    const onPointerDown = (event: PointerEvent) => {
      if (isOutside(event.target)) onDismiss()
    }
    const onFocusIn = (event: FocusEvent) => {
      if (isOutside(event.target)) onDismiss()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [ref, open, onDismiss])
}

'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import type { ReactNode, RefObject } from 'react'

import { cn } from '@/shared/lib/cn'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 팝업을 여닫는 버튼(Radix Trigger 로 감싼다 — aria-expanded·aria-controls 를 붙인다) */
  trigger: ReactNode
  /** 스크린 리더용 이름 */
  label: string
  /** 열 때 포커스를 옮길 요소. 없으면 팝업 안의 첫 포커스 가능한 요소 */
  initialFocusRef?: RefObject<HTMLElement | null>
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
  className?: string
  children: ReactNode
}

/**
 * 버튼 아래에 붙는 팝업(Radix Popover). 바깥 클릭·Esc 닫기, 포커스 이동·복귀(닫으면 버튼으로), 포털 렌더를 맡긴다.
 * 쓰는 곳: 상세 검색 팝업.
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  label,
  initialFocusRef,
  align = 'center',
  sideOffset = 16,
  className,
  children,
}: Props) {
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          aria-label={label}
          align={align}
          sideOffset={sideOffset}
          onOpenAutoFocus={
            initialFocusRef
              ? (event) => {
                  event.preventDefault()
                  initialFocusRef.current?.focus()
                }
              : undefined
          }
          className={cn(
            'rounded-button shadow-popover z-40 origin-(--radix-popover-content-transform-origin) bg-white outline-none',
            'motion-safe:data-[state=closed]:animate-popup-out motion-safe:data-[state=open]:animate-popup-in',
            className,
          )}
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

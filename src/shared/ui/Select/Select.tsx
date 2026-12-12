'use client'

import * as SelectPrimitive from '@radix-ui/react-select'

import { cn } from '@/shared/lib/cn'
import { Icon } from '@/shared/ui/Icon'

type Option<T extends string> = { value: T; label: string }

type Props<T extends string> = {
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
  /** 스크린 리더용 이름 */
  label: string
  className?: string
}

/**
 * 밑줄형 드롭다운(피그마 상세 검색의 "제목 ▾"). Radix Select — 키보드(화살표·Enter·Esc·타이핑 검색)·포커스·바깥 클릭 닫기를 맡긴다.
 * 피그마처럼 목록에는 현재 값을 뺀 나머지만 보인다(선택된 항목은 숨김).
 */
export function Select<T extends string>({ value, options, onChange, label, className }: Props<T>) {
  return (
    <SelectPrimitive.Root
      value={value}
      onValueChange={(next) => {
        const option = options.find((o) => o.value === next)
        if (option) onChange(option.value)
      }}
    >
      <SelectPrimitive.Trigger
        aria-label={label}
        className={cn(
          'typo-body2-bold border-divider text-fg-primary flex h-9 items-center justify-between border-b px-2 outline-none',
          className,
        )}
      >
        <SelectPrimitive.Value />
        <SelectPrimitive.Icon className="text-fg-subtitle">
          <Icon name="chevron-down" size={20} />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          className="shadow-popover motion-safe:data-[state=open]:animate-popup-in z-50 w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin) bg-white py-1"
        >
          <SelectPrimitive.Viewport>
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                className="typo-body2 text-fg-subtitle data-highlighted:bg-light-gray cursor-pointer px-2 py-1.5 outline-none data-[state=checked]:hidden"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

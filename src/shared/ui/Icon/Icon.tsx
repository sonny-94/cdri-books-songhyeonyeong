import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/cn'

const PATHS = {
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="2" fill="none" />
      <path d="m15.5 15.5 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  close: (
    <path
      d="m6 6 12 12M18 6 6 18"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      fill="none"
    />
  ),
  'chevron-down': (
    <path
      d="m6 9 6 6 6-6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  heart: (
    <path
      d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.1 4.5c2 0 3.4 1.1 4.9 2.9 1.5-1.8 2.9-2.9 4.9-2.9 3.5 0 5.7 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  ),
} as const

type IconName = keyof typeof PATHS

type IconProps = Omit<ComponentProps<'svg'>, 'children'> & {
  name: IconName
  /** 한 변 길이(px) */
  size?: number
}

/** 선 아이콘. 색은 currentColor 를 따른다(text-* 로 지정). 장식용이라 스크린 리더에서는 숨긴다. */
export function Icon({ name, size = 24, className, fill = 'none', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={fill}
      aria-hidden="true"
      className={cn('shrink-0', className)}
      {...props}
    >
      {PATHS[name]}
    </svg>
  )
}

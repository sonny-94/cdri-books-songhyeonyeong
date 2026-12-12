import { type ClassValue, clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * design-tokens/theme.css 의 글자 크기(text-title1 …)를 글자 색(text-fg-primary …)과 구분하게 알려 준다.
 * 알려 주지 않으면 tailwind-merge 가 둘을 같은 그룹으로 보고 앞의 것을 지운다.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['title1', 'title2', 'title3', 'body1', 'body2', 'caption', 'small'],
    },
  },
})

/** 조건부 className 을 합치고, 충돌하는 Tailwind 유틸리티는 뒤의 것을 남긴다. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

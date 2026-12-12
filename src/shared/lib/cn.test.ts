import { describe, expect, it } from 'vitest'

import { cn } from './cn'

describe('cn', () => {
  it('충돌하는 유틸리티는 뒤의 것을 남긴다', () => {
    expect(cn('bg-primary px-2', 'bg-light-gray')).toBe('px-2 bg-light-gray')
  })

  it('디자인 토큰의 글자 크기와 글자 색은 서로 지우지 않는다', () => {
    expect(cn('text-caption', 'text-fg-secondary')).toBe('text-caption text-fg-secondary')
  })

  it('거짓 값은 무시한다', () => {
    expect(cn('a', false, undefined, null, 'b')).toBe('a b')
  })
})

import { describe, expect, it } from 'vitest'

import { findViolations } from '../scripts/check-workarounds.mjs'

describe('check-workarounds', () => {
  it('근거 없는 우회를 잡는다', () => {
    expect(findViolations('const x = y as unknown as Z')).toHaveLength(1)
    expect(
      findViolations('// eslint-disable-next-line no-console -- 로그\nconsole.log(1)'),
    ).toHaveLength(1)
  })

  it('윗줄이나 같은 줄의 WORKAROUND(이슈 URL): 이유 는 통과', () => {
    expect(
      findViolations(
        '// WORKAROUND(https://github.com/o/r/issues/1): 라이브러리 타입 오류\nconst x = y as unknown as Z',
      ),
    ).toEqual([])
    expect(
      findViolations('const x = y as unknown as Z // WORKAROUND(https://x.dev/i/2): 이유'),
    ).toEqual([])
  })

  it('suppressHydrationWarning 은 WORKAROUND 표식이 있어야 한다', () => {
    expect(findViolations('<html suppressHydrationWarning>')).toHaveLength(1)
    expect(
      findViolations(
        '// WORKAROUND(https://github.com/o/r/issues/9): 테마 스크립트가 html class 를 먼저 바꾼다\n<html suppressHydrationWarning>',
      ),
    ).toEqual([])
  })

  it('이유 없는 WORKAROUND 표식은 통과시키지 않는다', () => {
    expect(
      findViolations('// WORKAROUND(https://x.dev/i/2):\nconst x = y as unknown as Z'),
    ).toHaveLength(1)
  })
})

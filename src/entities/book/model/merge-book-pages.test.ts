import { describe, expect, it } from 'vitest'

import type { Book } from './book'
import { mergeBookPages } from './merge-book-pages'

const book = (id: string, title = id) => ({ id, title }) as Book

describe('mergeBookPages', () => {
  it('페이지를 순서대로 잇는다', () => {
    expect(
      mergeBookPages([{ books: [book('a'), book('b')] }, { books: [book('c')] }]).map((b) => b.id),
    ).toEqual(['a', 'b', 'c'])
  })

  it('다음 페이지에 같은 책이 다시 오면 먼저 나온 것만 남긴다', () => {
    const merged = mergeBookPages([
      { books: [book('a', '첫 페이지'), book('b')] },
      { books: [book('a', '다음 페이지'), book('c')] },
    ])
    expect(merged.map((b) => b.id)).toEqual(['a', 'b', 'c'])
    expect(merged[0]?.title).toBe('첫 페이지')
  })
})

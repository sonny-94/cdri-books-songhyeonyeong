import type { Book } from './book'

/**
 * 받은 검색 결과 페이지들을 한 목록으로 잇는다. 카카오는 페이지가 넘어갈 때 같은 책(같은 ISBN)을 다시 주기도 해서,
 * 먼저 나온 것만 남긴다 — 목록 key(`book.id`)가 겹치면 React 가 줄을 잘못 재사용한다.
 */
export function mergeBookPages(pages: readonly { books: readonly Book[] }[]): Book[] {
  const seen = new Set<string>()
  return pages
    .flatMap((page) => page.books)
    .filter((book) => {
      if (seen.has(book.id)) return false
      seen.add(book.id)
      return true
    })
}

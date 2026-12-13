import { infiniteQueryOptions } from '@tanstack/react-query'

import type { Api } from '@/shared/axios/create-axios'

import { BOOK_MAX_PAGE, BOOK_PAGE_SIZE, type BookSearchParams } from '../model/book'
import { bookRepository } from '../repository/book-repository'

/** 페이지를 뺀 검색 조건. 페이지는 무한 스크롤이 이어 붙인다. */
export type BookSearchFilter = Omit<BookSearchParams, 'page' | 'size'>

const bookKeys = {
  all: ['book'] as const,
  searches: () => [...bookKeys.all, 'search'] as const,
  search: (filter: BookSearchFilter) => [...bookKeys.searches(), filter] as const,
}

export const bookQueries = {
  /**
   * 검색 결과 무한 스크롤. 페이지당 10개, 마지막 페이지(is_end)나 API 상한(50)에서 멈춘다.
   * http: 서버 렌더에서 첫 페이지를 받을 때만 서버 인스턴스를 넘긴다(app/page.tsx 의 prefetch). 브라우저는 생략 — 프록시 경유.
   * 키가 같아 서버가 받은 첫 페이지를 브라우저가 이어받고, 다음 페이지부터는 브라우저가 받는다.
   */
  search: (filter: BookSearchFilter, http?: Api) =>
    infiniteQueryOptions({
      queryKey: bookKeys.search(filter),
      queryFn: ({ pageParam }) =>
        bookRepository.searchBooks({ ...filter, page: pageParam, size: BOOK_PAGE_SIZE }, http),
      initialPageParam: 1,
      getNextPageParam: (lastPage, _pages, lastPageParam) =>
        lastPage.isEnd || lastPageParam >= BOOK_MAX_PAGE ? undefined : lastPageParam + 1,
    }),
}

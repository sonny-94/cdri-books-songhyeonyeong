import { infiniteQueryOptions } from '@tanstack/react-query'

import { BOOK_MAX_PAGE, BOOK_PAGE_SIZE, type BookSearchParams } from '../model/book'
import { bookRepository } from '../repository/book-repository'

/** 페이지를 뺀 검색 조건. 페이지는 무한 스크롤이 이어 붙인다. */
export type BookSearchFilter = Omit<BookSearchParams, 'page' | 'size'>

const bookKeys = {
  all: ['book'] as const,
  searches: () => [...bookKeys.all, 'search'] as const,
  search: (filter: BookSearchFilter) => [...bookKeys.searches(), filter] as const,
}

/** 카카오 API 도메인이라 서버에서 prefetch 하지 않는다. 클라이언트 content 가 처음 받는다. */
export const bookQueries = {
  /** 검색 결과 무한 스크롤. 페이지당 10개, 마지막 페이지(is_end)나 API 상한(50)에서 멈춘다. */
  search: (filter: BookSearchFilter) =>
    infiniteQueryOptions({
      queryKey: bookKeys.search(filter),
      queryFn: ({ pageParam }) =>
        bookRepository.searchBooks({ ...filter, page: pageParam, size: BOOK_PAGE_SIZE }),
      initialPageParam: 1,
      getNextPageParam: (lastPage, _pages, lastPageParam) =>
        lastPage.isEnd || lastPageParam >= BOOK_MAX_PAGE ? undefined : lastPageParam + 1,
    }),
}

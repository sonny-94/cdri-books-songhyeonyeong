import { queryOptions } from '@tanstack/react-query'

import type { BookSearchParams } from '../model/book'
import { bookRepository } from '../repository/book-repository'

const bookKeys = {
  all: ['book'] as const,
  searches: () => [...bookKeys.all, 'search'] as const,
  search: (params: BookSearchParams) => [...bookKeys.searches(), params] as const,
}

/** 카카오 API 도메인이라 서버에서 prefetch 하지 않는다. 클라이언트 content 가 처음 받는다. */
export const bookQueries = {
  search: (params: BookSearchParams) =>
    queryOptions({
      queryKey: bookKeys.search(params),
      queryFn: () => bookRepository.searchBooks(params),
    }),
}

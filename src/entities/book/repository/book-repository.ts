import type { Api } from '@/shared/axios/create-axios'

import { bookApi } from '../api/book-api'
import {
  type BookSearchParams,
  bookSearchParamsSchema,
  type BookSearchResult,
  bookSearchResultSchema,
} from '../model/book'

export const bookRepository = {
  /** http 를 넘기지 않으면 브라우저 인스턴스(프록시 경유)로 부른다. */
  async searchBooks(input: BookSearchParams, http?: Api): Promise<BookSearchResult> {
    const params = bookSearchParamsSchema.parse(input)
    return bookSearchResultSchema.parse(await bookApi.search(params, http))
  },
}

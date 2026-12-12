import { bookApi } from '../api/book-api'
import {
  type BookSearchParams,
  bookSearchParamsSchema,
  type BookSearchResult,
  bookSearchResultSchema,
} from '../model/book'

export const bookRepository = {
  async searchBooks(input: BookSearchParams): Promise<BookSearchResult> {
    const params = bookSearchParamsSchema.parse(input)
    return bookSearchResultSchema.parse(await bookApi.search(params))
  },
}

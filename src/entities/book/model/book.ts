import { z } from 'zod'

/**
 * 카카오 다음 검색 > 책 검색(GET /v3/search/book)
 * https://developers.kakao.com/docs/latest/ko/daum-search/dev-guide#search-book
 */

/** 검색 필드 제한. 없으면 전체(제목·저자·출판사·ISBN)에서 찾는다. */
export const bookSearchTargetSchema = z.enum(['title', 'isbn', 'publisher', 'person'])
export type BookSearchTarget = z.infer<typeof bookSearchTargetSchema>

/** 요청 파라미터. page·size 범위는 API 문서 기준(1~50). */
export const bookSearchParamsSchema = z.object({
  query: z.string().trim().min(1),
  sort: z.enum(['accuracy', 'latest']).optional(),
  page: z.number().int().min(1).max(50).optional(),
  size: z.number().int().min(1).max(50).optional(),
  target: bookSearchTargetSchema.optional(),
})
export type BookSearchParams = z.input<typeof bookSearchParamsSchema>

const bookDocumentSchema = z
  .object({
    title: z.string(),
    contents: z.string(),
    url: z.string(),
    /** ISBN10, ISBN13 을 공백으로 구분(둘 중 하나만 있을 수 있다) */
    isbn: z.string(),
    /** ISO 8601. 출간일이 없으면 빈 문자열 */
    datetime: z.string(),
    authors: z.array(z.string()),
    publisher: z.string(),
    translators: z.array(z.string()),
    price: z.number(),
    /** 할인가. 없으면 -1 */
    sale_price: z.number(),
    /** 썸네일 URL. 없으면 빈 문자열 */
    thumbnail: z.string(),
    status: z.string(),
  })
  .transform(({ sale_price, ...rest }) => ({
    ...rest,
    salePrice: sale_price >= 0 ? sale_price : null,
  }))

export type Book = z.infer<typeof bookDocumentSchema>

export const bookSearchResultSchema = z
  .object({
    meta: z.object({
      total_count: z.number().int(),
      pageable_count: z.number().int(),
      is_end: z.boolean(),
    }),
    documents: z.array(bookDocumentSchema),
  })
  .transform(({ meta, documents }) => ({
    totalCount: meta.total_count,
    pageableCount: meta.pageable_count,
    isEnd: meta.is_end,
    books: documents,
  }))

export type BookSearchResult = z.infer<typeof bookSearchResultSchema>

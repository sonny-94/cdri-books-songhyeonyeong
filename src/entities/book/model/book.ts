import { z } from 'zod'

/**
 * 카카오 다음 검색 > 책 검색(GET /v3/search/book)
 * https://developers.kakao.com/docs/latest/ko/daum-search/dev-guide#search-book
 */

/** 검색 필드 제한. 없으면 전체(제목·저자·출판사·ISBN)에서 찾는다. */
const bookSearchTargetSchema = z.enum(['title', 'isbn', 'publisher', 'person'])

/** 한 번에 받는 개수(피그마: 페이지당 10개) */
export const BOOK_PAGE_SIZE = 10

/** API 가 허용하는 마지막 페이지(문서 기준 1~50) */
export const BOOK_MAX_PAGE = 50

/** 요청 파라미터. page·size 범위는 API 문서 기준(1~50). */
export const bookSearchParamsSchema = z.object({
  query: z.string().trim().min(1),
  sort: z.enum(['accuracy', 'latest']).optional(),
  page: z.number().int().min(1).max(50).optional(),
  size: z.number().int().min(1).max(50).optional(),
  target: bookSearchTargetSchema.optional(),
})
export type BookSearchParams = z.input<typeof bookSearchParamsSchema>

/** 화면이 쓰는 책. 찜 목록(localStorage)도 이 모양으로 저장한다. */
export const bookSchema = z.object({
  /** 목록 key·찜 식별자. ISBN 이 없으면 상세 페이지 URL */
  id: z.string(),
  title: z.string(),
  contents: z.string(),
  url: z.string(),
  isbn: z.string(),
  datetime: z.string(),
  authors: z.array(z.string()),
  publisher: z.string(),
  translators: z.array(z.string()),
  price: z.number(),
  /** 할인가. 할인이 없으면 null(API 는 -1) */
  salePrice: z.number().nullable(),
  /** 썸네일 URL. 없으면 빈 문자열 */
  thumbnail: z.string(),
  status: z.string(),
})

export type Book = z.infer<typeof bookSchema>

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
    sale_price: z.number(),
    thumbnail: z.string(),
    status: z.string(),
  })
  .transform(({ sale_price, ...rest }): Book => ({
    ...rest,
    id: rest.isbn.trim() || rest.url,
    salePrice: sale_price >= 0 ? sale_price : null,
  }))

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

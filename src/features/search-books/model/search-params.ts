import {
  createLoader,
  createParser,
  createSerializer,
  parseAsInteger,
  parseAsStringLiteral,
} from 'nuqs/server'

import type { BookSearchFilter } from '@/entities/book'

/** 상세 검색 조건. 카카오 API 의 target(제목·저자·출판사) */
export const DETAIL_SEARCH_TARGETS = ['title', 'person', 'publisher'] as const
export type DetailSearchTarget = (typeof DETAIL_SEARCH_TARGETS)[number]

export const DETAIL_SEARCH_TARGET_LABELS: Record<DetailSearchTarget, string> = {
  title: '제목',
  person: '저자명',
  publisher: '출판사',
}

/** 앞뒤 공백을 지우고, 빈 검색어는 null(검색 전)로 정규화한다. 화면 코드에서 다시 방어하지 않는다. */
const parseAsKeyword = createParser({
  parse: (value) => value.trim() || null,
  serialize: (value: string) => value,
})

/**
 * URL 상태(?q=검색어&target=title|person|publisher)의 단일 정의. 서버(app/page.tsx 의 첫 페이지 prefetch)와
 * 클라이언트(useBookSearch)가 같은 parser 를 쓴다 — 어긋나면 서버가 받은 쿼리 키를 브라우저가 못 찾아 다시 요청한다.
 * - target 이 없으면 전체 검색, 있으면 상세 검색이다. 둘은 동시에 걸리지 않는다(피그마 상세 검색 결과).
 * - 잘못된 target(?target=abc)은 null(전체 검색)로 읽는다.
 * - page 는 지금까지 이어 받은 페이지 수(2 이상일 때만 URL 에 남는다). 새로고침하면 서버가 그만큼 받아 그려서
 *   목록 높이가 그대로이고, 브라우저가 스크롤 위치를 되살린다. 쿼리 키에는 들어가지 않는다.
 */
export const bookSearchParsers = {
  q: parseAsKeyword,
  target: parseAsStringLiteral(DETAIL_SEARCH_TARGETS),
  page: parseAsInteger,
}

/** 검색 조건 → 검색 화면 주소(`/?q=…`). 검색 전이면 `/` */
export const serializeBookSearch = createSerializer(bookSearchParsers)

/** 서버(app/page.tsx)에서 searchParams 를 읽는다. */
export const parseBookSearchParams = createLoader(bookSearchParsers)

/** URL 값 → 검색 조건. 검색 전(검색어 없음)이면 null. 서버·클라이언트가 이 함수 하나로 같은 쿼리 키를 만든다. */
export function toBookSearchFilter({
  q,
  target,
}: {
  q: string | null
  target: DetailSearchTarget | null
}): BookSearchFilter | null {
  return q ? { query: q, ...(target ? { target } : {}) } : null
}

import { createParser, parseAsStringLiteral } from 'nuqs'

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
 * URL 상태(?q=검색어&target=title|person|publisher)의 단일 정의.
 * - target 이 없으면 전체 검색, 있으면 상세 검색이다. 둘은 동시에 걸리지 않는다(피그마 상세 검색 결과).
 * - 잘못된 target(?target=abc)은 null(전체 검색)로 읽는다.
 * URL 에 두는 이유: 새로고침·링크 공유·뒤로 가기에서 같은 검색 결과를 다시 볼 수 있게.
 */
export const bookSearchParsers = {
  q: parseAsKeyword,
  target: parseAsStringLiteral(DETAIL_SEARCH_TARGETS),
}

'use client'

import { useQueryStates } from 'nuqs'

import type { BookSearchFilter } from '@/entities/book'

import {
  bookSearchParsers,
  type DetailSearchTarget,
  toBookSearchFilter,
} from '../model/search-params'

/**
 * URL 의 검색 조건을 읽고 바꾼다. 전체 검색과 상세 검색은 동시에 걸리지 않는다(피그마 상세 검색 결과):
 * - search(검색어): 전체 검색. 상세 검색 조건(target)을 지운다.
 * - detailSearch(조건, 검색어): 상세 검색. 전체 검색창은 비워진다(화면은 target 이 있으면 검색창에 검색어를 넣지 않는다).
 * history: 'push' — 검색마다 기록을 남겨 뒤로 가기로 이전 결과에 돌아간다.
 */
export function useBookSearch() {
  const [{ q, target }, setParams] = useQueryStates(bookSearchParsers, { history: 'push' })

  const filter: BookSearchFilter | null = toBookSearchFilter({ q, target })

  return {
    /** 전체 검색창에 보일 검색어(상세 검색 중이면 빈 문자열) */
    keyword: target ? '' : (q ?? ''),
    /** 검색 조건. 검색 전이면 null */
    filter,
    search: (keyword: string) => setParams({ q: keyword, target: null }),
    detailSearch: (detailTarget: DetailSearchTarget, keyword: string) =>
      setParams({ q: keyword, target: detailTarget }),
  }
}

/**
 * 마지막 검색 주소(`/?q=…&target=…`). 찜 목록 탭에 갔다가 헤더의 "도서 검색"으로 돌아올 때 검색을 이어 보이려고 기억한다.
 * 모듈 변수라 탭(페이지)을 새로 열면 비어 있다 — 그때는 빈 검색 화면(`/`)으로 간다.
 */
let lastSearchHref = '/'

export const getLastSearchHref = () => lastSearchHref

export const setLastSearchHref = (href: string) => {
  lastSearchHref = href
}

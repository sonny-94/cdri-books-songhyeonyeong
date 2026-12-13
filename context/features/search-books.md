# 도서 검색 (search-books)

- 상태: 완료
- 근거: `context/product.md` §도서 검색·검색 기록·상세 검색 팝업

## 배경

검색창(전체 검색)과 상세 검색 팝업으로 검색 조건을 URL 에 넣는다. 결과 목록은 `browse-search-results` 가 그린다.

## 수용 기준

- [x] AC-1: 검색어 + Enter → `?q=…`(history `push`, 뒤로 가기로 이전 검색). 앞뒤 공백·빈 검색어는 parser 가 정규화(빈 값 = 검색 전).
- [x] AC-2: 상세 검색(제목·저자명·출판사) → `?q&target=title|person|publisher`. 전체 검색과 상호 배타 — 상세 검색이면 검색창이 비고, 전체 검색이면 `target` 을 지운다.
- [x] AC-3: 검색 기록 최대 8개, 최신순, 중복은 맨 앞으로, 항목별 삭제, localStorage(`cdri-books:search-history`)라 다시 열어도 유지. ↑↓·Enter·Esc 로 고른다(combobox).
- [x] AC-4: 찜 목록 탭에 갔다가 헤더 "도서 검색"으로 돌아오면 마지막 검색 주소로 간다.

## 설계

- container `SearchBooks.tsx` → ui `SearchBar`(최근 검색어 combobox), `DetailSearchPopover`(shared `Popover`·`Select`).
- 정책 훅: `hooks/use-book-search.ts`(상호 배타, `push`, `setLoadedPages` 는 `?page` 를 `replace`), `hooks/use-search-history.ts`.
- model: `search-params.ts`(`bookSearchParsers`, 서버 loader `parseBookSearchParams`, `toBookSearchFilter`), `search-history.ts`(`SEARCH_HISTORY_LIMIT = 8`, `addSearchHistory`, `removeSearchHistory`), `last-search.ts`(`lastSearchStore` — sessionStorage. `AppHeader` 가 `useStorageStore` 로 읽는다. 새로고침해도 남고 새 탭이면 `/`).
- 쓰는 곳: `BookSearchView`(`useBookSearch` 의 `filter` 를 결과 영역에 넘김), `app/page.tsx`(서버 prefetch).

## 검증

- 단위: `model/search-history.test.ts`.
- e2e: `search.spec.ts`(상세 검색이 저자명으로 검색하고 검색창을 비움), `search-history.spec.ts`(8개·최신순·유지·삭제), `wishlist.spec.ts`(탭 이동 후 마지막 검색 유지).

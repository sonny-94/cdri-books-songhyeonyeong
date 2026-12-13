# 검색 결과 목록 (browse-search-results)

- 상태: 완료
- 근거: `context/product.md` §도서 검색

## 배경

검색 조건(`filter`)으로 카카오 책 검색 결과를 10개씩 무한 스크롤로 보인다. 첫 페이지는 서버가 그린다.

## 수용 기준

- [x] AC-1: 결과 건수("총 N건")와 10권씩 목록, 끝에 닿으면 다음 페이지(마지막 페이지 `isEnd` 나 50페이지에서 멈춤).
- [x] AC-2: 검색 전이거나 결과가 없으면 "검색된 결과가 없습니다.".
- [x] AC-3: 이어 받은 페이지 수를 `?page` 에 남긴다(`replace`). 새로고침하면 서버가 그만큼 그리고 보던 줄로 돌아간다(sessionStorage, `VirtualList`).
- [x] AC-4: 다음 페이지가 실패하면 자동 재요청 대신 "다시 시도" 버튼.
- [x] AC-5: 검색 조건이 바뀌면 새 결과가 올 때까지 이전 결과를 유지(`useDeferredValue`).

## 설계

- container `BrowseSearchResults.tsx`(빈 상태, 조건마다 `SectionErrorBoundary key` > `Suspense` + `Skeleton`) → `SearchResultList.tsx`(`useSuspenseInfiniteQuery(bookQueries.search(filter))`, `VirtualList` + `InfiniteScrollTrigger`, `BookRow`).
- 찜 버튼은 view 가 `renderAction` slot 으로, 페이지 수는 `onLoadedPagesChange` 콜백으로 넘긴다(feature 끼리 import 하지 않음).
- 서버: `app/page.tsx` 가 `fetchInfiniteQuery({ ...bookQueries.search(filter, getServerKakaoApi()), pages: params.page ?? 1 })`, 실패는 `app/error.tsx`. 브라우저는 프록시 `/api/kakao`.

## 검증

- 단위: `entities/book/model/book.test.ts`(응답 변환), `shared/axios/create-axios.test.ts`, `tests/kakao-proxy.test.ts`.
- e2e: `search.spec.ts`(10권 → 끝까지 내려 25권·`page=3`, 구매하기 새 탭, 새로고침 후 보던 줄), `search-error.spec.ts`(다음 페이지 502 → 재요청 1회에서 멈춤 → "다시 시도"로 이어 받기).

## 결정·미결

- 없음.

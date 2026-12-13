---
name: new-feature
description: 사용자 행동 하나(검색, 토글, 필터, 저장)를 features 슬라이스로 추가한다. "X 버튼 기능", "필터 추가", "저장 기능" 같은 요청에 사용.
---

# 새 feature 추가

예제: `src/features/search-books`(URL 상태 + 정책 훅 + 검색 기록 저장), `src/features/toggle-wishlist`(브라우저 저장소 변경), `src/features/browse-search-results`(조회 목록 영역).

0. **feature 가 필요한가?** 사용자 행동 UI 나 흐름 로직(정책 판단, 중복 실행 방지, 여러 쿼리 조합)이 있을 때만 만든다. 단순 조회라면 feature·훅을 만들지 말고 해당 영역 feature 의 container 에서 `useSuspenseInfiniteQuery(bookQueries.search(filter))` 처럼 바로 쓴다(`browse-search-results` 의 `SearchResultList`).
1. 이름은 동사-명사 kebab-case(`toggle-wishlist`). 이미 비슷한 feature 가 있으면 새로 만들지 말고 그것을 고친다.
2. 필요한 entity 가 없으면 먼저 `new-entity`.
3. **URL 상태** (`search-books` 처럼):
   - `model/<name>.ts` 에 nuqs parser 하나(`bookSearchParsers`, `nuqs/server` 에서 import 해 서버 loader `parseBookSearchParams` 와 같이 쓴다). 잘못된 값·빈 값은 parser 에서 null 로 정규화해 화면에서 다시 방어하지 않는다.
   - 정책이 있으면 `hooks/use-<name>.ts` 에 `useQueryStates` + 정책을 고정한다(`use-book-search`: 전체 검색은 `target` 을 지우고 상세 검색은 `target` 을 넣는다, history `push`). 정책 판단은 이 한 곳에서만.
4. **브라우저 저장값** (`toggle-wishlist`, 검색 기록처럼):
   - 저장소는 `createStorageStore({ key, schema, fallback })`(zod 검증)로 `model/` 에 둔다. 도메인 데이터면 entity(`wishlistStore`), 이 행동에만 쓰면 feature(`searchHistoryStore`).
   - 바꾸는 규칙은 순수 함수(`toggleWishlist`, `addSearchHistory` — 최대 8개, 중복 없음)로 두고 단위 테스트한다.
   - container 는 `useStorageStore(store)` 로 읽고 `store.set((prev) => rule(prev, …))` 로 바꾼다.
5. 컴포넌트 — `'use client'`, 접근성 이름(aria-label, role) 포함. 훅·저장소를 쓰는 진입 컴포넌트는 슬라이스 루트 `<Name>.tsx`(container: `SearchBooks`, `WishlistToggle`), props 만 받는 표시 조각은 `ui/<Name>/<Name>.tsx`(`SearchBar`, `DetailSearchPopover`, `HeartButton`).
6. `index.ts` 로 공개. feature 를 import 하는 곳은 app·views·widgets 뿐이다(`eslint.config.mjs` 의 `ALLOWED`, 예: `AppHeader` → `getLastSearchHref`). 다른 feature 는 import 하지 않는다 — 필요하면 slot·콜백 props(`renderAction`, `onLoadedPagesChange`)로 받고 view 가 끼운다(`BookSearchView` 가 `renderAction={(book) => <WishlistToggle book={book} />}`).
7. 순수 로직은 `model/*.test.ts`, 흐름은 `e2e/` 에 시나리오(새로고침·뒤로 가기 후 상태 유지 포함). e2e 는 `./fixtures` 의 `test`(콘솔 에러 검사, `kakaoRequests`)와 `searchBooks` 를 쓰고, 카카오 응답은 가짜 카카오 서버(`e2e/fake-kakao.mjs`)가 준다.
8. `context/features/<slug>.md` 를 `_TEMPLATE.md` 로 만든다.
9. `npm run verify && npm run e2e`.

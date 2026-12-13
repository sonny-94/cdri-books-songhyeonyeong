---
name: new-screen
description: 새 화면(라우트)을 추가한다. "X 페이지 만들어줘", "새 화면" 같은 요청에 사용.
---

# 새 화면 추가

패턴: **page(서버)가 첫 화면에 필요한 카카오 데이터를 서버 인스턴스로 `fetchInfiniteQuery` 해 `HydrationBoundary` 안에 view 하나를 그림(실패하면 던져 에러 경계) → view(`'use client'`)가 제목을 그리고 영역마다 에러 경계, features 를 배치하고 feature 끼리는 slot·콜백 props 로 이어 줌 → localStorage 영역은 feature 의 `ClientOnly`(`ssr:false`)로 브라우저에서 처음 그림.**
예제: `src/app/page.tsx`(URL 읽기·첫 페이지 prefetch) → `src/views/book-search/BookSearchView.tsx`(`SearchBooks` + `BrowseSearchResults` + 찜 버튼 slot). localStorage 예제: `views/wishlist` → `BrowseWishlistClientOnly`. 자세히: docs/data-flow.md §5.

1. **데이터 준비.** 필요한 entity·쿼리가 없으면 `new-entity`.
2. **feature** `src/features/<verb-noun>/` — 화면 영역(목록 등)은 feature 로 둔다(widgets 는 여러 화면이 쓰는 헤더 같은 블록만).
   - `<Name>.tsx` — `'use client'` container. 조회는 `useSuspenseInfiniteQuery(bookQueries.search(filter))`·`useSuspenseQuery`, 저장값은 `useStorageStore(store)`. 단순 조회를 감싸는 훅을 만들지 않는다.
   - 검색 조건처럼 키가 바뀌면 `useDeferredValue` 로 이전 결과 유지, 조건마다 `SectionErrorBoundary key=…` > `Suspense fallback={<Skeleton …/>}`(`BrowseSearchResults` 참고).
   - container 는 인스턴스를 넘기지 않는다(`bookQueries.search(filter)` = 브라우저 인스턴스). 서버가 같은 키로 넣어 둔 데이터가 있으면 그대로 쓴다.
   - 다른 feature(찜 버튼 등)는 import 하지 않고 slot(`renderAction: (book) => ReactNode`)·콜백 props 로 받는다.
   - `<Name>ClientOnly.tsx` — `dynamic(() => import('./<Name>').then((m) => m.<Name>), { ssr: false, loading: () => <Skeleton …/> })`. 쓰는 곳: localStorage 영역(서버 렌더와 값이 달라 hydration 불일치가 난다). `useIsClient`·`useCanRender*` 게이트 금지(lint).
   - `index.ts` 에서 view 가 쓰는 것(`<Name>` 또는 `<Name>ClientOnly`)을 공개.
3. **view** `src/views/<screen>/<Screen>View.tsx` — `'use client'`. `kakao-server-axios` import·`typeof window` 금지(lint).
   - 제목은 바로 그린다. 헤더(`AppHeader`)는 `app/layout.tsx` 가 모든 화면에 그린다.
   - 영역마다 `<SectionErrorBoundary title="…">` > feature container(또는 `<NameClientOnly />`). feature 끼리 이어 줄 것은 여기서 넘긴다(`renderAction={(book) => <WishlistToggle book={book} />}`, `onLoadedPagesChange={setLoadedPages}`).
   - `src/views/<screen>/index.ts` 로 공개.
4. **page** `src/app/<route>/page.tsx` — 서버 쪽 조립.
   - 카카오 데이터가 필요하면 async 로: feature 의 loader(`parseBookSearchParams`, 클라이언트와 같은 parser)·`toBookSearchFilter` 로 조건을 만든다 → `getQueryClient()` → `await queryClient.fetchInfiniteQuery({ ...xQueries.y(filter, getServerKakaoApi()), pages: params.page ?? 1 })`(이어 받은 페이지 수만큼, 실패하면 던져 `app/error.tsx`). `getServerKakaoApi` 는 app 에서만 import 한다(lint) → `<HydrationBoundary state={dehydrate(queryClient)}><ScreenView /></HydrationBoundary>`(`app/page.tsx` 참고).
   - 데이터가 없으면 동기 함수로 view 하나만(`app/wishlist/page.tsx`). 제목은 `export const metadata`.
   - 정적 렌더 화면에서 nuqs·`useSearchParams` 를 읽는 클라이언트 영역을 두면 `<Suspense fallback={…}>` 로 감싼다. `searchParams` 를 읽는 page 는 동적 렌더라 필요 없다.
   - 헤더 내비게이션이 필요하면 `widgets/app-header/AppHeader.tsx` 의 `NAV` 에 링크 추가.
5. **e2e** `e2e/<screen>.spec.ts` 에 `./fixtures` 의 `test`(콘솔 에러가 나면 실패)로 화면 진입 + 콘솔 에러 없음 + 빈 상태 + (URL 상태가 있으면) 새로고침·뒤로 가기 시나리오. 카카오 응답은 가짜 카카오 서버(`e2e/fake-kakao.mjs`)가 준다 — 서버 렌더와 프록시가 둘 다 부르므로 `?q` 로 바로 열어도 된다(docs/testing.md §3).
6. `context/features/` 에 기능 문서, 라우트가 늘면 `context/product.md` 의 화면 표도 고친다.
7. `pnpm verify && pnpm e2e`.

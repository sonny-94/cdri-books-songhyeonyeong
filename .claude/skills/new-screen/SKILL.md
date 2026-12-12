---
name: new-screen
description: 새 화면(라우트)을 추가한다. "X 페이지 만들어줘", "새 화면" 같은 요청에 사용.
---

# 새 화면 추가

패턴: **page 는 view 하나 → view(서버 컴포넌트)가 껍데기를 그리고 영역마다 에러 경계 → 첫 화면에 필요한 카카오 데이터는 view 가 서버 인스턴스로 prefetch 해 `HydrationBoundary` 안에서 서버가 그림(실패하면 실패한 쿼리를 지우고 `ClientOnly` 폴백) → localStorage 영역은 widget 의 `ClientOnly`(`ssr:false`)로 브라우저에서 처음 그림.**
예제: `src/app/page.tsx`(`searchParams` 전달) → `src/views/book-search/BookSearchView.tsx`(async) + `prefetch-first-page.ts` → `features/search-books` + `widgets/search-results`(`SearchResults` / 폴백 `SearchResultsClientOnly`). localStorage 예제: `views/wishlist` → `WishlistBooksClientOnly`. 자세히: docs/data-flow.md §5.

1. **데이터 준비.** 필요한 entity·쿼리가 없으면 `new-entity`(새 외부 API 면 먼저 `new-upstream`).
2. **widget** `src/widgets/<name>/`
   - `<Name>.tsx` — `'use client'` container. 조회는 `useSuspenseInfiniteQuery(bookQueries.search(filter))`·`useSuspenseQuery`, 저장값은 `useStorageStore(store)`. 단순 조회를 감싸는 훅을 만들지 않는다.
   - 검색 조건처럼 키가 바뀌면 `useDeferredValue` 로 이전 결과 유지, 조건마다 `SectionErrorBoundary key=…` > `Suspense fallback={<Skeleton …/>}`(`SearchResults` 참고).
   - container 는 인스턴스를 넘기지 않는다(`bookQueries.search(filter)` = 브라우저 인스턴스). 서버가 같은 키로 넣어 둔 데이터가 있으면 그대로 쓴다.
   - `<Name>ClientOnly.tsx` — `dynamic(() => import('./<Name>').then((m) => m.<Name>), { ssr: false, loading: () => <Skeleton …/> })`. 쓰는 곳: localStorage 영역(서버 렌더와 값이 달라 hydration 불일치가 난다), 서버 prefetch 실패 폴백(서버 렌더 중엔 브라우저 인스턴스를 쓸 수 없다). `useIsClient`·`useCanRender*` 게이트 금지(lint).
   - `index.ts` 에서 view 가 쓰는 것(`<Name>`, `<Name>ClientOnly`)을 공개.
3. **view** `src/views/<screen>/<Screen>View.tsx` — 서버 컴포넌트(`'use client'` 금지).
   - 껍데기(`AppHeader`, 제목)는 바로 그린다.
   - 카카오 데이터 영역: `searchParams` 를 받는 async 컴포넌트로 만들고, feature 의 loader(`parseBookSearchParams`, 클라이언트와 같은 parser)·`toBookSearchFilter` 로 조건을 만든다 → `getQueryClient()` → view 슬라이스의 `prefetch-*.ts`(`import 'server-only'`)가 `queryClient.prefetchInfiniteQuery(xQueries.y(filter, getServerKakaoApi()))` 후 상태를 확인, 실패면 `logError` + `removeQueries` 하고 false → 성공이면 `<SectionErrorBoundary>` > `<HydrationBoundary state={dehydrate(queryClient)}><Name /></HydrationBoundary>`, 실패면 `<NameClientOnly />`(`prefetchFirstPage` 참고).
   - localStorage 영역: `<SectionErrorBoundary title="…">` > `<NameClientOnly />`.
   - 정적 렌더 view 에서 nuqs·`useSearchParams` 를 읽는 클라이언트 영역을 두면 `<Suspense fallback={…}>` 로 감싼다. `searchParams` 를 읽는 view 는 동적 렌더라 필요 없다(`BookSearchView`).
   - `src/views/<screen>/index.ts` 로 공개.
4. **page** `src/app/<route>/page.tsx` — 동기 함수, view 하나만 그린다(URL 이 필요하면 `searchParams` 를 view 에 그대로 넘긴다). 제목은 `export const metadata`(`app/wishlist/page.tsx` 참고). 헤더 내비게이션이 필요하면 `widgets/app-header` 에 링크 추가.
5. **e2e** `e2e/` 에 화면 진입 + 콘솔 에러 없음 + 빈 상태 + (URL 상태가 있으면) 새로고침·뒤로 가기 시나리오. 카카오 응답은 `page.route('**/api/proxy/kakao/**', …)` 로 고정한다 — 브라우저 요청만 가로챈다. 서버 첫 페이지 요청은 가로챌 수 없으니(더미 키라 실패 → `ClientOnly` 폴백) 서버 렌더 결과에 기대는 시나리오는 그 점을 고려한다(docs/testing.md §3).
6. `pnpm verify && pnpm e2e`.

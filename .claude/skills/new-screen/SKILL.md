---
name: new-screen
description: 새 화면(라우트)을 추가한다. "X 페이지 만들어줘", "새 화면" 같은 요청에 사용.
---

# 새 화면 추가

패턴은 하나다(스트리밍 SSR): **서버(view)에서 prefetch 를 시작만 → 진행 중인 쿼리째 HydrationBoundary → 섹션마다 에러 경계 + Suspense → 클라이언트 content 는 useSuspenseQuery 로 이어받아 읽기만.**
예제: `src/app/todos/page.tsx` → `src/views/todos/TodosView.tsx` → `src/widgets/todo-board`. 자세히: docs/data-flow.md §5.

1. **데이터 준비.** 필요한 entity·쿼리가 없으면 `new-entity`(새 백엔드 API 면 먼저 `new-upstream`).
2. **view** `src/views/<screen>/<Screen>View.tsx` — 서버 컴포넌트(`'use client'` 금지).
   - URL 상태가 있으면 feature 의 nuqs loader 로 읽는다(클라이언트와 같은 parser — 쿼리 키가 같아야 hydrate 가 맞는다).
   - **공개 API** 데이터: 첫 렌더에 필요한 쿼리를 **모두** `prefetch(xQueries.y(...))` 로 **시작만** 한다(await 하지 않음).
     빠뜨리면 브라우저가 같은 요청을 다시 한다(e2e ③) — 게이트로 덮지 말고 prefetch 를 추가한다.
   - **await 할지 정한다**(docs/data-flow.md §5 표): 데이터로 `notFound()`/`redirect()` 를 정하거나 `generateMetadata` 에 데이터가 필요하면 그 데이터만 `await fetchOnServer(...)`. 비JS 크롤러에 꼭 노출해야 하는 본문만 generateMetadata 와 같은 조회를 쓰게 하거나 Suspense 밖에 둔다(docs/data-flow.md §5 — 측정 방법 포함).
     메타데이터와 본문이 같은 조회를 쓸 때만 "params 검증 → `fetchOnServer`" 를 함수 하나로 묶어 view 슬라이스의 `.ts` 에 둔다(예: `views/todo-detail/get-todo-or-not-found.ts`).
     이 화면은 서버 컴포넌트가 바로 그리는 읽기 전용 화면이다(클라이언트 content 없음). 커지거나 상호작용이 생기면 views 로 분리한다. 본문을 Suspense 안에서 스트리밍하면 htmlLimitedBots 봇에게는 404, 일반 브라우저·Googlebot 에게는 200 + not-found + noindex 가 된다(Next 동작). 브라우저에도 404 가 필요하면 본문을 Suspense 밖에 둔다.
     이런 상세로 가는 링크가 목록처럼 많으면 `<Link prefetch={false}>`(기본 prefetch 가 상세를 통째로 미리 렌더한다).
   - **인증 API** 데이터: prefetch 하지 않는다(서버 코드에서 import 하면 lint 에러). 그 영역은 `next/dynamic` `ssr:false` 로 감싼 클라이언트 컴포넌트로(예: `widgets/me-panel/MePanelClientOnly.tsx`, `src/app/me`).
   - `<HydrationBoundary state={dehydrateServerQueries()}>` 안에서 섹션마다 `SectionErrorBoundary` > `Suspense fallback={<Skeleton …/>}` > content.
   - `src/views/<screen>/index.ts` 로 공개.
3. **content** — widget(여러 feature 조합) 또는 feature 의 `'use client'` 컴포넌트.
   - `useSuspenseQuery(xQueries.y(...))` 로 읽기만. `useQuery`·`useEffect` 로 다시 받지 않는다.
   - 단순 조회는 이렇게 바로 쓴다. 이것만 감싸는 훅을 만들지 않는다(빈 전달 레이어 금지, docs/architecture.md §6). 흐름 로직이 있을 때만 feature 훅(`new-feature`).
   - 클라이언트에서 키가 바뀌면(필터·페이지) `useDeferredValue` 로 이전 화면 유지.
   - `useIsClient`·`useCanRender*` 같은 게이트 금지(lint).
4. **page** `src/app/<route>/page.tsx` — 동기 함수, 조립만: 껍데기(제목·레이아웃, Suspense 밖) + `Suspense fallback` > `<View searchParams={searchParams} />`.
   - 로그인 필요 같은 redirect 는 page 가 아니라 `src/proxy.ts` 에.
5. **e2e** `e2e/` 에 화면 진입 + 콘솔 에러 없음 + (URL 상태가 있으면) 바꾼 뒤 새로고침·뒤로 가기 시나리오. 첫 진입 후 `/api/proxy` 요청 0건(`e2e/streaming.spec.ts` ③ 참고).
6. `pnpm verify && pnpm e2e`.

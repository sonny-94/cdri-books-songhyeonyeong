---
paths:
  - 'src/views/**'
  - 'src/app/**'
---

# views / app 규칙

- `app/` 은 라우팅 파일만. page 는 조립만 한다: `SectionErrorBoundary` > `Suspense` > View. 데이터 호출·상태를 두지 않는다.
- view 는 서버 컴포넌트(`'use client'` 금지). 순서: URL 읽기(nuqs loader) → `prefetch(xQueries.y(...))`(**await 하지 않음**, 공개 API 만) → `<HydrationBoundary state={dehydrateServerQueries()}>` → 섹션마다 `SectionErrorBoundary` > `Suspense`.
- 서버에서 자기 `/api` 를 부르지 않는다. 요청 헤더(host, x-forwarded-*)로 주소를 만들지 않는다.
- 서버 요청 실패는 넘어간 promise 가 거절되며 그 섹션의 `SectionErrorBoundary` 가 받는다. 껍데기(제목·레이아웃)는 page 에서 Suspense 밖에 둔다(즉시 응답).
- 새 화면은 docs/data-flow.md §5 패턴 한 가지로 만든다(`new-screen` 스킬).
- 인증 API 도메인 entity 는 import 하지 않는다(lint) — 그 영역은 `next/dynamic` `ssr:false` 클라이언트 컴포넌트가 브라우저에서 받는다(예: `widgets/me-panel`).
- `redirect()` 는 page·view 에서 쓰지 않는다. redirect 는 `src/proxy.ts` 한 곳.
- page 를 동기 함수로 두고 `searchParams` Promise 를 view 에 넘긴다(셸을 먼저 그리고 데이터 영역만 스트리밍).
- route handler 는 얇게. 업스트림 전달은 `src/server/upstream.ts`.

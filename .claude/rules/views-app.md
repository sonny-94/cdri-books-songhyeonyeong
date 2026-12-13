---
paths:
  - 'src/views/**'
  - 'src/app/**'
---

# views / app 규칙

- `app/` 은 라우팅 파일만. 서버 쪽 조립은 page 한 곳: 필요하면 URL 을 읽어 첫 데이터를 prefetch 하고 view 하나를 그린다(`metadata` 도 page 에). layout 은 헤더(`AppHeader`)를 모든 화면에 한 번 그린다. `server` 를 import 하는 레이어는 app 뿐이다.
- 카카오 데이터는 page 가 서버에서 첫 페이지를 받는다: `parseBookSearchParams`(nuqs `createLoader`, 클라이언트와 같은 parser) → `toBookSearchFilter` → `getQueryClient()` → `await queryClient.fetchInfiniteQuery({ ...bookQueries.search(filter, getServerKakaoApi()), pages: params.page ?? 1 })` → `<HydrationBoundary state={dehydrate(queryClient)}>` 안에 view. 실패는 던져 `app/error.tsx` 가 받는다(폴백 분기 없음). 서버에서 `kakaoAxios`(기본값, 상대 경로)로 부르지 않는다. 예: `app/page.tsx`.
- view 는 `'use client'` 클라이언트 조립(`server` import 금지, `typeof window` 분기 금지). 제목을 그리고 영역마다 `SectionErrorBoundary` 를 두고 features 를 배치한다. feature 끼리는 import 하지 않으므로 view 가 이어 준다 — 찜 버튼은 slot(`renderAction={(book) => <WishlistToggle book={book} />}`), 페이지 수 기록은 콜백(`onLoadedPagesChange={setLoadedPages}`). 예: `views/book-search/BookSearchView.tsx`, `views/wishlist/WishlistView.tsx`.
- localStorage 를 쓰는 영역은 feature 의 `<Name>ClientOnly`(`next/dynamic` `ssr:false`)로 넣는다(`BrowseWishlistClientOnly`).
- `searchParams` 를 읽는 page 는 동적 렌더라 nuqs 를 쓰는 클라이언트 영역(`SearchBooks`)을 `Suspense` 로 감싸지 않아도 된다. 정적 렌더 화면에서 URL 을 읽는 클라이언트 영역을 두면 `Suspense` 로 감싼다.
- 서버에서 자기 `/api` 를 부르지 않는다(서버는 서버 인스턴스로 카카오 직접). 요청 헤더(host, x-forwarded-\*)로 주소를 만들지 않는다.
- 새 화면은 `new-screen` 스킬 패턴으로 만든다.
- `redirect()` 는 page·view 에서 쓰지 않는다(lint). 필요하면 `src/proxy.ts` 한 곳.
- route handler 는 얇게. 카카오 전달은 `src/server/kakao-proxy.ts` 의 `forwardToKakao`(프록시 `app/api/kakao/[...path]/route.ts`, GET 만).

---
paths:
  - 'src/views/**'
  - 'src/app/**'
---

# views / app 규칙

- `app/` 은 라우팅 파일만. page 는 view 하나를 그린다(필요하면 `metadata`, `searchParams` 는 view 에 그대로 넘김). 데이터 호출·상태를 두지 않는다.
- view 는 서버 컴포넌트(`'use client'` 금지, URL 을 읽으면 async). 껍데기(헤더·제목)를 그리고 영역마다 `SectionErrorBoundary` 를 둔다. 예: `views/book-search/BookSearchView.tsx`, `views/wishlist/WishlistView.tsx`.
- 카카오 데이터는 view 가 서버에서 첫 페이지를 받는다: `parseBookSearchParams`(nuqs `createLoader`, 클라이언트와 같은 parser) → `toBookSearchFilter` → view 안에서 `await queryClient.fetchInfiniteQuery(bookQueries.search(filter, getServerKakaoApi()))` → `<HydrationBoundary state={dehydrate(queryClient)}>` 안에 widget. 실패는 던져 `app/error.tsx` 가 받는다(폴백 분기 없음). 서버에서 `kakaoAxios`(기본값, 상대 경로)로 부르지 않는다.
- localStorage 를 쓰는 영역은 widget 의 `<Name>ClientOnly`(`next/dynamic` `ssr:false`)로 넣는다(`WishlistBooksClientOnly`).
- `searchParams` 를 읽는 view 는 동적 렌더라 nuqs 를 쓰는 클라이언트 영역(`SearchBooks`)을 `Suspense` 로 감싸지 않아도 된다. 정적 렌더 view 에서 URL 을 읽는 클라이언트 영역을 두면 `Suspense` 로 감싼다.
- 서버에서 자기 `/api` 를 부르지 않는다(서버는 서버 인스턴스로 카카오 직접). 요청 헤더(host, x-forwarded-\*)로 주소를 만들지 않는다.
- 새 화면은 `new-screen` 스킬 패턴으로 만든다.
- `redirect()` 는 page·view 에서 쓰지 않는다(lint). 필요하면 `src/proxy.ts` 한 곳.
- route handler 는 얇게. 업스트림 전달은 `src/server/upstream.ts`(프록시 `app/api/proxy/[upstream]/[...path]/route.ts`).

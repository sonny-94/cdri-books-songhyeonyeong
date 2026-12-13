# 성능

이 앱이 성능을 위해 하는 일과 그 이유. 측정 수치는 두지 않는다 — 기준이 되는 것은 아래 규칙이다.

## 1. 첫 화면: 검색 결과 첫 페이지까지 서버가 그린다

- view 는 클라이언트 컴포넌트지만 서버에서도 렌더되므로 헤더·제목·레이아웃·검색창이 HTML 로 나간다.
- 검색어가 있는 URL(새로고침·공유 링크)이면 `app/page.tsx` 가 첫 페이지(10건, `?page` 가 있으면 그만큼)를 서버에서 카카오로 직접 받아 결과까지 HTML 에 넣는다(`fetchInfiniteQuery` + `HydrationBoundary`). 빈 화면 → 스켈레톤 → 결과의 두 단계를 거치지 않고, 서버는 프록시를 거치지 않아 왕복이 하나 준다.
- 대가: 첫 바이트가 카카오 응답(`KAKAO_API_TIMEOUT_MS` 상한)을 기다린다. 실패하면 `app/error.tsx` 가 보인다.
- 브라우저는 같은 쿼리 키로 서버 데이터를 이어받는다. `staleTime` 60초 안이라 hydrate 직후 다시 요청하지 않고, 다음 페이지부터 프록시로 받는다.
- 찜 목록은 `next/dynamic` `ssr: false`(`BrowseWishlistClientOnly`)로 브라우저에서 처음 그리고, 그동안 `loading` 스켈레톤이 자리를 지킨다.

## 2. 무한 스크롤

- 검색 결과는 `useSuspenseInfiniteQuery` 로 10개씩 받는다(`BOOK_PAGE_SIZE`). `is_end` 거나 API 상한(50페이지)이면 더 부르지 않는다.
- 목록 끝 감지는 `shared/ui/InfiniteScrollTrigger` 의 `IntersectionObserver`(`rootMargin` 아래 200px) — 스크롤 이벤트마다 레이아웃을 계산하지 않고, 끝에 닿기 조금 전에 다음 페이지를 시작한다.
- 다음 페이지가 없거나 불러오는 중이면(`!hasNextPage || isFetchingNextPage`) 관찰을 끊는다. 같은 페이지를 두 번 부르지 않는다.
- 다음 페이지 요청이 실패하면(`isFetchNextPageError`) 트리거를 내리고 "다음 검색 결과를 불러오지 못했습니다" + "다시 시도" 버튼을 보인다. 트리거가 화면에 남은 채 실패를 되풀이하는 무한 재요청을 막는다(`features/browse-search-results/SearchResultList.tsx`).
- 찜 목록도 같은 트리거로 10개씩 이어 그린다(데이터는 이미 localStorage 에 있고, 그리는 양만 나눈다).
- 두 목록 모두 `shared/ui/VirtualList`(`@tanstack/react-virtual` 의 `useWindowVirtualizer`)로 그린다. 화면 근처 줄(+위아래 5줄)만 DOM 에 두고, 목록 높이는 전체만큼 잡는다. 줄 높이는 예상값(`BOOK_ROW_HEIGHT` 101px)으로 시작해 그린 뒤 재고(`measureElement`), 상세보기를 펼쳐 높이가 바뀌어도 따라간다. 수백 줄을 이어 받아도 DOM 크기가 일정하다.
- 서버 렌더와 hydrate 첫 렌더가 같도록 스크롤 0·창 높이 1080 으로 시작한다(`initialOffset`·`initialRect`).

## 2-1. 새로고침해도 보던 위치

- 이어 받은 페이지 수를 URL `?page` 에 남긴다(`history: 'replace'`, 1 이면 지움). 새로고침하면 서버가 `fetchInfiniteQuery({ pages })` 로 그만큼 받아 그린다. 찜 목록도 그린 페이지 수를 `?page` 에 둔다.
- 떠날 때(`pagehide`) 화면 맨 위 줄 번호를 주소별로 sessionStorage(`scroll:<주소>`)에 두고, 다시 그리면(목록 시작 위치 `scrollMargin` 을 잰 뒤 한 번) `scrollToIndex` 로 그 줄로 간다.
- 목록까지 스크롤해 내려가 있었을 때만 저장한다. 목록이 아직 화면 맨 위에 닿지 않았으면(검색창·제목이 보이는 상태) 저장값을 지워, 새로고침하면 페이지 맨 위에서 시작한다(`shared/ui/VirtualList`).
- 브라우저 기본 스크롤 복원은 쓰지 않는다. 가상 목록이 마운트하며 스크롤을 다시 잡아 기본 복원이 취소되고, 줄 높이가 예상값과 다르면(펼침·좁은 화면) 픽셀 위치로는 다른 줄에 닿기 때문이다.

## 3. 검색 조건이 바뀔 때

- `BrowseSearchResults` 는 `useDeferredValue(filter)` 로 새 결과가 도착할 때까지 이전 결과를 그대로 보여 준다. 검색마다 스켈레톤으로 깜빡이지 않는다. 이때 `Suspense` 는 검색이 바뀌어도 그대로 두고 `key` 는 안쪽 에러 경계에만 준다 — Suspense 를 새로 만들면 처음 보는 경계라 지연 렌더 중에도 스켈레톤이 바로 보인다(e2e 로 확인).
- 같은 조건의 결과는 `staleTime` 60초 동안 캐시에서 바로 그린다(뒤로 가기·같은 검색어 재검색). 창 포커스 때 다시 받지 않는다(`refetchOnWindowFocus: false`) — `shared/query/query-client.ts`.
- 재시도는 다시 보내서 나아질 수 있는 실패(network·timeout·server)만 1회. 4xx 는 다시 보내지 않는다.

## 4. 이미지

- 표지는 `next/image`(`entities/book/ui/BookThumbnail`)로 그린다. `width`·`height` 를 주고 `sizes` 를 실제 표시 폭(`${width}px`)으로 정해 필요한 크기의 이미지만 받는다. 기본 lazy 로딩이라 화면 밖 표지는 받지 않는다.
- 허용 호스트는 `next.config.ts` 의 `images.remotePatterns`(`search1.kakaocdn.net`) 하나.
- 썸네일이 없는 책은 같은 크기의 회색 칸으로 자리를 지켜 목록 줄 높이가 흔들리지 않는다(레이아웃 이동 없음).

## 5. 폰트

- `next/font/google` 의 Noto Sans KR(쓰는 굵기 300·500·700만)을 `display: 'swap'` 으로 self-host 한다(`app/layout.tsx`). 외부 폰트 요청이 첫 렌더를 막지 않는다.

## 6. 하지 않는 것

- 스크롤 이벤트 + `getBoundingClientRect` 로 끝 감지.
- 검색 조건이 바뀔 때마다 목록을 비우고 스켈레톤으로 다시 그리기.
- `<img>` 로 원본 크기 표지 받기, 크기 없는 이미지로 줄 높이 흔들기.
- 측정 없이 `useMemo`·`memo` 를 덧대기 — 느린 곳을 확인한 뒤에만 둔다.

---
paths:
  - 'src/features/**'
  - 'src/widgets/**'
---

# features / widgets 규칙

- feature 는 사용자 행동 하나(동사-명사 이름, 예: `search-books`, `toggle-wishlist`). widget 은 여러 feature·entity 를 한 영역으로 조합(예: `search-results`, `wishlist-books`).
- 같은 레이어의 다른 슬라이스를 import 하지 않는다. 둘이 필요하면 위 레이어(widget/view)에서 조합한다.
- axios 인스턴스·entity api 를 직접 쓰지 않는다(lint). 조회는 entity queries 로.
- 카카오 데이터 영역(`SearchResults`)은 view 가 서버에서 받은 첫 페이지를 `HydrationBoundary` 로 넘겨 서버에서도 그려진다 — container 는 `bookQueries.search(filter)`(인스턴스 생략 = 브라우저)로 같은 키를 읽는다. 서버 실패 폴백용으로 `SearchResultsClientOnly`(`next/dynamic` `ssr:false`)를 둔다. localStorage 영역은 `WishlistBooksClientOnly` 로 브라우저에서 처음 그린다.
- feature 훅은 흐름 로직(정책 판단, 중복 실행 방지, 쿼리 조합)이 있을 때만 만든다(예: `use-book-search` — 전체/상세 검색 상호 배타, history `push`). 단순 조회를 감싸는 훅을 만들지 않는다 — container 에서 entity queries 를 바로 쓴다.
- 조회는 `useSuspenseQuery`·`useSuspenseInfiniteQuery` 로 읽기만. `useQuery`·`useInfiniteQuery` 금지(lint). 로딩·실패는 바깥 Suspense / SectionErrorBoundary 가 맡는다.
- 클라이언트에서 쿼리 키가 바뀌면(검색 조건) `useDeferredValue` 로 이전 화면을 유지한다(`SearchResults`).
- `useIsClient`·`useIsMounted`·`useCanRender*` 같은 클라이언트 전용 렌더 게이트 금지(lint). 서버가 그릴 수 없는 영역은 `ssr:false`(`*ClientOnly.tsx`)로.
- 브라우저 저장값은 `useStorageStore(store)` 로 구독하고, 바꾸는 규칙(최대 개수·중복 제거·토글)은 `model/` 순수 함수로 둔다(예: `addSearchHistory`, `toggleWishlist`).
- URL 상태는 nuqs. parser 는 `model/` 에 하나(`bookSearchParsers`). `window.history` 금지.
- **Pure UI**: 앱 상태(서버 데이터·URL 상태·저장값)는 슬라이스 루트 container(`<Name>.tsx`)에서만 읽는다. `ui/` 는 props·UI 자신의 `useState`·콜백 props 만(TanStack 조회 훅, entity queries·api·repository import 는 lint). 표시 조건 계산이 쌓이면 `model/` 의 `to<Name>ViewModel(state)` + 단위 테스트.
- 서버 모듈(`@/server/*`, `next/headers`)을 import 하지 않는다.
- 자세히: docs/data-flow.md, docs/architecture.md

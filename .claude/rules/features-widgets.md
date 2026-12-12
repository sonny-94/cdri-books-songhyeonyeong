---
paths:
  - 'src/features/**'
  - 'src/widgets/**'
---

# features / widgets 규칙

- feature 는 사용자 행동 하나(동사-명사 이름). widget 은 여러 feature·entity 를 한 영역으로 조합.
- 같은 레이어의 다른 슬라이스를 import 하지 않는다. 둘이 필요하면 위 레이어(widget/view)에서 조합한다.
- 변경은 entity 의 `xRepository` 메서드를 mutationFn 으로. axios 인스턴스·api 를 직접 쓰지 않는다(lint).
- 인증 API 데이터 영역은 `next/dynamic` `ssr:false` 로 감싼 클라이언트 컴포넌트에서만 받는다(서버 렌더 안 함).
- feature 훅은 흐름 로직(낙관적 업데이트·롤백, 중복 실행 방지, 쿼리 조합, 정책)이 있을 때만 만든다. 단순 조회를 감싸는 훅을 만들지 않는다 — content 에서 entity queries 를 바로 쓴다(docs/architecture.md §6).
- content 는 읽기만: `useSuspenseQuery(xQueries.y(...))`. `useQuery` 금지. 로딩·실패는 바깥 Suspense / SectionErrorBoundary 가 맡는다. 첫 렌더 데이터는 view 의 prefetch 에서 온다.
- 클라이언트에서 쿼리 키가 바뀌면(필터·페이지) `useDeferredValue`/`startTransition` 으로 이전 화면을 유지한다.
- `useIsClient`·`useIsMounted`·`useCanRender*` 같은 클라이언트 전용 렌더 게이트 금지(lint). SSR 문제는 prefetch 로 고친다.
- mutation 은 요청 단위 낙관적 업데이트: 바꾼 항목만 바꾸고, onError 에서 그 항목만 되돌리고, onSettled 에서 `xKeys.all` 무효화. 토스트·로그는 넣지 않는다(MutationCache 가 한다).
- URL 상태는 nuqs. parser 는 `model/` 에 하나, 서버 loader 와 클라이언트 hook 이 같이 쓴다. `window.history` 금지.
- **Pure UI**: 앱 상태(서버 데이터·mutation·URL 상태)는 슬라이스 루트 container(`<Name>.tsx`)에서만 읽는다. `ui/` 는 props·UI 자신의 `useState`·콜백 props 만(조회·mutation 훅, entity queries·api·repository import 는 lint). 표시 조건 계산이 쌓이면 `model/` 의 `to<Name>ViewModel(state)` + 단위 테스트(docs/architecture.md §7).
- 서버 모듈(`@/server/*`, `next/headers`)을 import 하지 않는다.
- 자세히: docs/data-flow.md §5(새 화면 패턴), §7–8(낙관적 업데이트, URL 상태)

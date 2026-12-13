---
paths:
  - 'src/entities/**'
---

# entities 규칙

- 구조: `model/`(요청·응답 zod 스키마, 타입, 순수 함수·저장소) → `api/`(인스턴스를 인자로 받고 기본값은 브라우저 인스턴스, URL·메서드·파라미터만, 반환 unknown) → `repository/`(요청 parse → api → 응답 parse → 도메인 타입) → `queries/`(키·`xQueries.y(params, http?)`) → `ui/`(표시 전용). 예: `entities/book`.
- **api·repository·queries 는 엔드포인트가 있으면 항상 둔다.** 엔드포인트 하나 = api 함수 하나 = repository 메서드 하나.
- axios 인스턴스(`@/shared/axios/<name>-axios`)는 `api/` 에서만 import 한다(lint). repository·queries 는 `Api` 타입(`@/shared/axios/create-axios`)의 `http?` 인자를 그대로 아래로 넘기기만 한다. 화면은 인스턴스를 모른다.
- 인스턴스는 둘이다. 브라우저는 기본값 `kakaoAxios`(프록시 경유, 브라우저 전용), 서버(`app/page.tsx` 의 prefetch)는 `src/shared/axios/kakao-server-axios.ts` 의 `getServerKakaoApi()` 를 넘긴다. 인스턴스는 쿼리 키에 넣지 않는다 — 서버가 받은 첫 페이지를 브라우저가 같은 키로 이어받는다.
- repository 에 try/catch·console 을 두지 않는다. 실패는 그대로 던지고 분류는 classifyError, 표시·로그는 에러 경계(`SectionErrorBoundary`)가 한다. api 반환을 DTO 타입으로 선언하지 않는다(검증은 zod).
- 쿼리 키 뿌리(`xKeys`)는 여기에만. queries 는 repository 를 인자로 받지 않는다(인스턴스 `http?` 만). 페이지가 있는 목록은 `infiniteQueryOptions`(예: `bookQueries.search`).
- 브라우저 저장 데이터는 `model/` 에 `createStorageStore`(zod 스키마) + 순수 함수로 둔다(예: `wishlistStore`, `toggleWishlist`). 순수 함수는 단위 테스트.
- 다른 entity 를 import 하지 않는다. 여러 도메인을 묶는 로직은 feature `model/` 로.
- `ui/` 는 상호작용을 모른다. 찜 버튼 같은 행동은 slot 으로 받아 view 가 feature 를 끼운다(예: `BookRow` 의 `wishlistSlot`).
- 카카오 엔드포인트를 추가하면 `src/app/api/kakao/[...path]/route.ts` 의 `ALLOWED_PATHS` 에도 경로를 추가한다.
- 자세히: docs/data-flow.md

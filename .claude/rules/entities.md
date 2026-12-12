---
paths:
  - 'src/entities/**'
---

# entities 규칙

- 구조: `model/`(요청·응답 zod 스키마, 타입, 순수 함수) → `api/`(인스턴스 직접 import, URL·메서드·파라미터만, 반환 unknown) → `repository/`(요청 parse → api → 응답 parse → 도메인 타입) → `queries/`(키·`xQueries.y(params)`) → `ui/`(표시 전용).
- **api·repository·queries 는 엔드포인트가 있으면 항상 둔다.** 엔드포인트 하나 = api 함수 하나 = repository 메서드 하나.
- axios 인스턴스(`@/shared/axios/<name>-axios`)는 `api/` 에서만 import 한다(lint). repository·queries·화면은 인스턴스를 모른다.
- 도메인 종류: 공개 API(`main-axios` 등 절대 주소, 서버 prefetch 가능) / 인증 API(`auth-axios`, 브라우저 전용 — 이 entity 는 서버 코드에서 import 하면 lint 에러).
- repository 에 try/catch·console 을 두지 않는다. 실패는 그대로 던지고 분류·로그는 classifyError·QueryCache 가 한다. api 반환을 DTO 타입으로 선언하지 않는다(검증은 zod).
- 쿼리 키 뿌리(`xKeys`)는 여기에만. queries 는 인자에 인스턴스·repository 를 받지 않는다.
- 다른 entity 를 import 하지 않는다. 여러 도메인을 묶는 로직은 feature `model/` 로.
- `ui/` 는 상호작용을 모른다. 버튼·체크박스는 `action` 같은 slot 으로 받아 widget 이 feature 를 끼운다.
- 인증 API 엔드포인트를 추가하면 `src/server/upstreams.ts` 의 그 업스트림 `routes` 에도 추가한다.
- 자세히: docs/data-flow.md §2–3

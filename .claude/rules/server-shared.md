---
paths:
  - 'src/server/**'
  - 'src/shared/**'
---

# server / shared 규칙

- `src/server/*` 는 첫 줄이 `import 'server-only'`. 환경 변수는 `server/env.ts`(서버 전용)·`shared/config/public-env.ts`(NEXT_PUBLIC)에서만(zod 검증).
- axios 인스턴스는 `shared/axios/create-axios.ts` 의 `createAxios` 로만 만들고, 도메인마다 `shared/axios/<name>-axios.ts` 하나. 봉투 어댑터는 `shared/axios/envelopes.ts`. axios import 는 shared/axios·shared/error 에서만.
- 인터셉터는 분류만 한다. 토스트·console·로그인 이동, baseURL 을 보고 갈라지는 분기 금지.
- `fetch` 는 `server/upstream.ts`(프록시 전달)에서만.
- 인증 헤더는 `server/auth.ts` 의 `getAuthHeaders()` 한 곳, 쓰는 곳은 프록시 하나. 서버용 인증 인스턴스는 만들지 않는다. 프록시로 부르는 인증 업스트림은 `server/upstreams.ts` 에 등록.
- shared 는 도메인 단어를 모른다. 도메인이 생기면 entities 로.
- 에러 판단은 `classifyError` 하나(axios 에러·ZodError·AppError). 메시지 문자열로 분기하지 않는다.
- `console` 은 `shared/log` 에서만. 로그 필드는 원시값만(에러 객체·바디·헤더 금지).
- 자세히: docs/data-flow.md §3, docs/errors-and-logging.md

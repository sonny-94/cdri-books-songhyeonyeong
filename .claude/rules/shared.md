---
paths:
  - 'src/shared/**'
---

# shared 규칙

- `shared/axios/kakao-server-axios.ts` 는 첫 줄이 `import 'server-only'` 이고 app(page·route)에서만 import 한다(lint). 환경 변수는 `shared/axios/kakao-server-axios.ts`(서버 전용) 한 곳에서만(zod 검증). `NEXT_PUBLIC_` 변수는 쓰지 않는다 — 카카오 REST API 키(`KAKAO_REST_API_KEY`)는 브라우저에 나가지 않는다.
- axios 인스턴스는 `shared/axios/create-axios.ts` 의 `createAxios` 로만 만든다. 카카오 인스턴스는 둘: 브라우저 `shared/axios/kakao-axios.ts`(baseURL `/api/kakao`), 서버 `shared/axios/kakao-server-axios.ts` 의 `getServerKakaoApi()`(`KAKAO_API_BASE_URL` 로 직접, `getKakaoServerConfig().headers` 를 헤더로, env 는 첫 호출 때 읽음). 봉투 어댑터는 없다 — 성공 바디는 그대로, 카카오 에러 바디만 응답 인터셉터가 `AppError` 로. axios import 는 shared/axios·shared/error 에서만. 브라우저 인스턴스(`kakao-axios`)는 `entities/*/api` 에서만, 서버 인스턴스(`kakao-server-axios`)는 app 에서만 import 한다.
- 인터셉터는 분류만 한다. 알림·console·화면 이동, baseURL 을 보고 갈라지는 분기 금지.
- `fetch` 는 `app/api/kakao/[...path]/route.ts`(프록시 전달)에서만.
- 카카오 인증 헤더는 `shared/axios/kakao-server-axios.ts` 한 곳(`getKakaoServerConfig().headers`), 쓰는 곳은 프록시(`app/api/kakao/[...path]/route.ts`)와 같은 파일의 `getServerKakaoApi()`. 프록시가 부를 수 있는 경로는 `app/api/kakao/[...path]/route.ts` 의 `ALLOWED_PATHS`(GET 만, 목록 밖 404).
- `typeof window` 분기는 환경 경계 파일(`shared/log`, `query-client.ts`)만.
- shared 는 도메인 단어를 모른다. 도메인이 생기면 entities 로. 브라우저 저장소는 `shared/lib/storage-store.ts`(키·스키마는 쓰는 슬라이스가 정한다).
- 에러 판단은 `classifyError` 하나(axios 에러·ZodError·AppError). 메시지 문자열로 분기하지 않는다.
- `console` 은 `shared/log` 에서만. 로그 필드는 원시값만(에러 객체·바디·헤더 금지).
- 자세히: docs/data-flow.md, docs/errors-and-logging.md

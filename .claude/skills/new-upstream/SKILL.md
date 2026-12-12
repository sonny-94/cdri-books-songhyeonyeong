---
name: new-upstream
description: fe 가 부를 외부 API(업스트림, 도메인 인스턴스)를 하나 더 붙인다. "다른 외부 API 연동", "새 API 서버 추가" 같은 요청에 사용. 이미 있는 업스트림(카카오)에 엔드포인트만 추가하면 new-entity.
---

# 업스트림(도메인 인스턴스) 추가

브라우저는 업스트림을 **서버 프록시를 거쳐** 부르고(키를 브라우저가 보지 않게), 서버 렌더는 서버 인스턴스로 **직접** 부른다. 지금 있는 것은 `kakao` 하나다(`src/server/upstreams.ts`, 브라우저 `src/shared/axios/kakao-axios.ts`, 서버 `src/server/kakao-api.ts`). 자세히: docs/data-flow.md.

1. **API 확인**: 주소·인증 방식(고정 키, 헤더 이름)·성공/에러 응답 바디를 문서와 실제 응답으로 확인한다. 모르면 추측하지 말고 묻는다.
2. **허용 목록** `src/server/upstreams.ts` 의 `PROXIED_UPSTREAMS` 에 `<name>: { routes: [{ method, pattern }] }` 를 추가한다. 프록시(`/api/proxy/<name>/*`)는 여기 있는 메서드·경로만 전달한다.
3. **환경 변수** — `<NAME>_API_BASE_URL`·`<NAME>_API_TIMEOUT_MS` 는 `src/server/env.ts` 가 upstreams 목록으로 자동 검증한다. 비밀 키가 있으면 `env.ts` 에 직접 추가(`KAKAO_REST_API_KEY` 처럼 zod 검증). `.env.example` 에 주석과 함께 추가하고, 배포 환경에 넣는 것은 사람에게 알린다. `NEXT_PUBLIC_` 에 두지 않는다.
4. **인증 헤더** `src/server/auth.ts` 에 `get<Name>Headers()` 를 추가한다(`getKakaoHeaders()` 처럼 요청마다 env 에서 만든다). 지금 `src/server/upstream.ts` 는 모든 업스트림에 `getKakaoHeaders()` 를 붙이므로, 업스트림 이름으로 헤더 함수를 고르게 고친다. `tests/kakao-proxy.test.ts` 처럼 헤더·허용 목록·502/504 테스트를 추가한다.
5. **응답 규약** — `createAxios` 는 봉투 어댑터가 없다: 성공 바디는 그대로 돌려주고(모양 검증은 repository 의 zod), 4xx/5xx 는 응답 에러 인터셉터가 카카오 에러 바디 `{ errorType, message }` 를 safeParse 해 `errorType` 을 code 로, kind 는 `kindFromStatus(status)` 로 `AppError` 를 만든다(바디가 달라도 상태 코드로는 분류된다, code 만 빠짐). 새 업스트림의 성공 바디에 래퍼(`{ code, data }`)가 있거나 에러 코드를 살려야 하면 `createAxios` 의 변환을 어떻게 나눌지 먼저 **사람과 정한다**. `src/shared/axios/create-axios.test.ts` 처럼 테스트를 추가한다.
6. **브라우저 인스턴스** `src/shared/axios/<name>-axios.ts` — `createAxios({ baseURL: '/api/proxy/<name>', timeoutMs, beforeRequest })`. `beforeRequest` 로 서버 렌더 중 호출을 에러로 멈추는 것은 `kakao-axios.ts` 를 따른다. 알림·console·baseURL 분기를 넣지 않는다.
   - `typeof window` 가드를 쓰므로 `eslint.config.mjs` 의 `ENV_BOUNDARY_FILES` 에 추가해야 한다 — lint 설정이라 **사람 확인**을 받는다.
7. **서버 인스턴스**(서버 렌더에서 받을 때만) `src/server/<name>-api.ts` — `import 'server-only'`, `get<Name>ServerApi()` 함수 안에서 `getServerEnv().upstreams.<name>` 과 `get<Name>Headers()` 로 `createAxios({ baseURL, timeoutMs, headers })`(`kakao-api.ts` 처럼, env 는 첫 호출 때 읽는다).
8. **사용** 그 업스트림의 entity 를 `new-entity` 로 만든다(api 가 브라우저 인스턴스를 기본값으로 import 하고 `http` 인자로 서버 인스턴스를 받는다).
9. `pnpm verify`.

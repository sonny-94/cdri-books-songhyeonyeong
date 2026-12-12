---
name: new-upstream
description: fe 가 부를 백엔드 API(업스트림, 도메인 인스턴스)를 하나 더 붙인다. "결제 API 붙여줘", "다른 서버 API 연동", "외부 API 추가" 같은 요청에 사용. 이미 있는 인스턴스에 엔드포인트만 추가하면 new-entity.
---

# 업스트림(도메인 인스턴스) 추가

자세히: docs/data-flow.md §3 "API 도메인 두 종류", "업스트림 추가".

1. **종류를 정한다.**
   - 공개 API: 인증 없이 부른다 → 서버 prefetch 와 브라우저가 같은 절대 주소를 직접 부른다(프록시 없음, 업스트림 CORS 필요).
   - 인증 API: 사용자 토큰이 필요하다 → 브라우저 전용, 프록시(/api/proxy/<name>)가 쿠키 토큰을 붙인다. 서버 prefetch 금지.
     모르면 추측하지 말고 묻는다.
2. **봉투 규약을 실제 응답으로 확인한다.** 성공·업무 실패·4xx/5xx 응답 바디를 하나씩 본다.
   - 같으면 `codeMessageDataEnvelope` 재사용. 다르면 `src/shared/axios/envelopes.ts` 에 `Envelope`:
     `unwrap(body, status)`(zod parse → 업무 실패면 `AppError(business, code)` → data), `toError(status, body)`(업무 코드표 → kind, 못 읽으면 `kindFromStatus`).
   - `src/shared/axios/create-axios.test.ts` 의 "봉투가 다른 두 번째 업스트림"처럼 테스트를 추가한다.
3. **인스턴스** `src/shared/axios/<name>-axios.ts` — `createAxios({ baseURL, timeoutMs, envelope })`. 토스트·console·baseURL 분기를 넣지 않는다.
   - 공개 API: `src/shared/config/public-env.ts` 에 `<NAME>_API_BASE_URL: process.env.NEXT_PUBLIC_<NAME>_API_BASE_URL`(글자 그대로) 추가, baseURL 은 `publicEnv.<NAME>_API_BASE_URL`. 업스트림에 fe origin CORS 허용을 요청한다.
   - 인증 API: baseURL `/api/proxy/<name>` + 서버 렌더 중 호출 가드(`auth-axios.ts` 처럼). `eslint.config.mjs` 의 `AUTH_AXIOS`·`ENV_BOUNDARY_FILES` 에 추가(사람 확인 필요). `src/server/upstreams.ts` 에 `<name>: { envelope, routes, refreshPath? }` 등록 — 서버 env `<NAME>_API_BASE_URL`·`<NAME>_API_TIMEOUT_MS` 는 자동으로 검증된다.
4. **환경 변수** `.env.example`(공개: `NEXT_PUBLIC_<NAME>_API_BASE_URL`, 인증: `<NAME>_API_BASE_URL`·`<NAME>_API_TIMEOUT_MS`). 워크스페이스면 `workspace.config.json` 의 fe `env`. 배포 환경에 넣는 것은 사람에게 알린다. 비밀은 `NEXT_PUBLIC_` 에 두지 않는다.
5. **인증 방식이 다르면**(업스트림 고정 키 등) 서버 env 로 받아 `src/server/auth.ts` 에 함수를 하나 더 두고 프록시(`server/upstream.ts`)가 부른다. 브라우저 인스턴스에 토큰·키를 넣지 않는다. `tests/auth-headers.test.ts` 에 케이스.
6. **사용** 그 업스트림의 entity 를 `new-entity` 로 만든다(api 가 새 인스턴스를 import).
7. `pnpm verify`.

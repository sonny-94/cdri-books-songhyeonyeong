# 에러 처리와 로깅

## 1. 원칙

- 던지는 쪽은 원래 에러를 그대로 던진다: 전송 실패는 `AxiosError`, 계약 위반은 `ZodError`. 앱이 판단한 실패(업무 코드 거절, 4xx/5xx 응답의 봉투 해석, 인증 인스턴스의 서버 오용)는 `AppError` 를 만든다.
- 받는 곳은 **`classifyError` 하나**로 판단한다(`isAxiosError`·`ZodError`·`AppError` → 같은 `kind`). `error.message` 를 정규식으로 뒤져 종류를 맞히지 않는다 — 메시지가 바뀌면 분기가 조용히 틀린다.
- 사용자에게 보여 줄 문장, 재시도 여부, 로그 레벨은 모두 `classifyError` 결과에서 나온다. 화면마다 문구를 따로 만들지 않는다.

## 2. 에러 종류

| kind           | 언제                                                     | retryable | 로그 레벨 |
| -------------- | -------------------------------------------------------- | :-------: | --------- |
| `network`      | 요청이 서버에 닿지 못함(`AxiosError`, response 없음)     |    ✅     | error     |
| `timeout`      | axios `ECONNABORTED`/`ETIMEDOUT`, 408, 504, be 코드 8001 |    ✅     | error     |
| `validation`   | 400/422                                                  |           | warn      |
| `unauthorized` | 401                                                      |           | warn      |
| `forbidden`    | 403                                                      |           | warn      |
| `not_found`    | 404                                                      |           | warn      |
| `business`     | 2xx 인데 봉투 `code !== "0000"`                          |           | warn      |
| `contract`     | 응답 모양이 스키마와 다름, JSON 아님                     |           | error     |
| `server`       | 5xx                                                      |    ✅     | error     |
| `unknown`      | 그 밖                                                    |           | error     |

- 응답이 있으면 be 업무 코드(`1000` validation, `2000` not_found, `4100` unauthorized, `8000`·`9999` server, `8001` timeout)를 HTTP 상태보다 먼저 본다. 코드표는 백엔드의 `ResultCode` 와 같다. 없거나 모르는 코드면 상태 코드로.
- `retryable` 인 실패만 TanStack Query 가 1회 재시도한다(`shared/query/query-client.ts`).
- 4xx 성격은 사용자 쪽 문제라 warn, 시스템 문제는 error. 알림(알람)은 error 에만 건다.
- 종류·업무 코드를 추가할 때는 `app-error.ts` 의 유니온, `classify-error.ts` 의 문구·집합·`KIND_BY_CODE`, `classify-error.test.ts` 를 같이 고친다.

## 3. 어디서 잡나

```
page.tsx
 └ SectionErrorBoundary       ← 영역 하나의 실패 (서버 prefetch 실패, useSuspenseQuery 실패)
     └ Suspense
         └ View → Widget
app/error.tsx                 ← 영역 경계가 없는 곳의 라우트 실패
app/global-error.tsx          ← root layout 자체의 실패 (provider·CSS 없이 그린다)
app/not-found.tsx             ← notFound() / 없는 경로
MutationCache.onError         ← 모든 mutation 실패: 로그 + 토스트 (한 곳)
```

- `SectionErrorBoundary` 는 Next 의 `catchError`(next/error)로 만든다. 직접 만든 React 에러 경계와 달리 `redirect()`·`notFound()` 같은 프레임워크 신호를 가로채지 않는다.
- "다시 시도"는 `useQueryErrorResetBoundary().reset()` 으로 쿼리 에러를 지운 뒤 `retry()` 로 영역을 다시 그린다. reset 없이 retry 만 하면 캐시에 남은 에러가 그대로 다시 던져진다.
- 서버 컴포넌트에서 온 에러는 운영 환경에서 메시지가 가려지고 `digest` 만 온다. 화면은 일반 문구를 보여 주고, 원인은 서버 로그(`server/query.ts` 의 `prefetch failed`)와 digest 로 맞춘다.
- 페이지 전체를 실패시키지 말고, 실패할 수 있는 데이터 영역마다 `SectionErrorBoundary` 를 둔다.

## 4. 401 과 화면 처리

axios 인터셉터·프록시는 **분류만** 한다. 토스트·로그인 이동은 하지 않는다 — 어느 화면에서 어떤 맥락으로 불렸는지 모르기 때문이다.
로그인 화면이 생기면 `shared/query/query-client.ts` 의 `QueryCache`/`MutationCache` `onError` 에서 `classifyError(error).kind === 'unauthorized'` 를 보고 이동시킨다(한 곳).
토큰 갱신은 프록시가 먼저 시도한다(docs/data-flow.md §3 인증). 그래도 401 이면 갱신도 실패한 것이다.

## 5. mutation 실패

각 mutation 은 **롤백만** 책임진다. 로그와 토스트는 `createQueryClient` 의 `MutationCache.onError` 에서 한 번만 한다.
이유: 화면마다 `onError` 에서 토스트를 띄우면 같은 실패에 토스트가 두 번 뜨거나 문구가 제각각이 된다.
특정 화면에서 다른 처리가 필요하면(예: 폼 필드에 서버 검증 메시지 표시) 그 mutation 의 `onError` 에서 하되 토스트는 띄우지 않는다.

## 6. 로거 (`shared/log`)

```ts
import { logger, logError } from '@/shared/log'

const log = logger.child('checkout') // scope: app.checkout
log.info('order placed', { orderId: 42 })
logError(log, 'payment failed', error, { orderId: 42 }) // kind/status/code 만 뽑아 classify 결과의 레벨로
```

- `console` 은 `shared/log` 에서만 쓴다(eslint `no-console`).
- 서버에서는 JSON 한 줄(`{"time","level","scope","message",...}`)로 남긴다. 수집기가 그대로 파싱한다. 브라우저에서는 사람이 읽는 형태.
- **필드에는 원시값만.** 에러 객체·요청/응답 바디·헤더·토큰을 넣지 않는다. 에러는 `logError` 가 `errorKind/status/code` 만 뽑고, 계약 위반(ZodError)이면 틀린 경로(`contractPaths`)만 더한다 — 값은 남기지 않는다.
- `debug` 는 운영 빌드에서 버린다.
- 외부 수집기(Sentry 등)를 붙일 때는 `write()` 한 곳만 바꾼다. 화면 코드는 바뀌지 않는다.

## 7. 업스트림 프록시의 에러

`src/server/upstream.ts`:

- 허용 목록에 없는 경로 → `404 {code:"2000"}`
- 업스트림에 닿지 못함 → `502 {code:"8000"}`, 시간 초과 → `504 {code:"8001"}`
- 업스트림 응답은 상태 코드와 바디를 그대로 전달한다(봉투 해석은 브라우저의 인증 인스턴스 인터셉터가 한다). 그래서 이 파일만 axios 인스턴스가 아니라 `fetch` 를 쓴다.
- 시간 초과는 fetch 의 `TimeoutError` 로 구분한다(이 파일 안에서만).
- 업스트림 주소나 원인 메시지는 응답에 싣지 않는다. 로그에만 분류와 경로를 남긴다.

# 에러 처리와 로깅

## 1. 원칙

- 던지는 쪽은 원래 에러를 그대로 던진다: 전송 실패는 `AxiosError`, 계약 위반은 `ZodError`. 앱이 판단한 실패(4xx/5xx 응답의 카카오 에러 바디 해석, 브라우저 인스턴스 `kakaoAxios` 의 서버 오용)는 `AppError` 를 만든다. 응답이 없는 실패(시간 초과·연결 실패)는 `AxiosError` 그대로 둔다.
- 받는 곳은 **`classifyError` 하나**로 판단한다(`isAxiosError`·`ZodError`·`AppError` → 같은 `kind`). `error.message` 를 정규식으로 뒤져 종류를 맞히지 않는다 — 메시지가 바뀌면 분기가 조용히 틀린다.
- 사용자에게 보여 줄 문장, 재시도 여부, 로그 레벨은 모두 `classifyError` 결과에서 나온다. 화면마다 문구를 따로 만들지 않는다.

## 2. 에러 종류

| kind           | 언제                                                  | retryable | 로그 레벨 |
| -------------- | ----------------------------------------------------- | :-------: | --------- |
| `network`      | 요청이 서버에 닿지 못함(`AxiosError`, response 없음)  |    ✅     | error     |
| `timeout`      | axios `ECONNABORTED`/`ETIMEDOUT`, 408, 504            |    ✅     | error     |
| `validation`   | 400/422 (카카오 `MissingParameter`·`InvalidArgument`) |           | warn      |
| `unauthorized` | 401 (카카오 `AccessDeniedError` — 키 오류)            |           | warn      |
| `forbidden`    | 403                                                   |           | warn      |
| `not_found`    | 404 (프록시 허용 목록 밖 포함)                        |           | warn      |
| `business`     | 업무 규칙 거절. 카카오 API 에는 없다(예약된 종류)     |           | warn      |
| `contract`     | 응답 모양이 스키마와 다름, JSON 아님                  |           | error     |
| `server`       | 5xx (프록시 502 포함)                                 |    ✅     | error     |
| `unknown`      | 그 밖                                                 |           | error     |

- 카카오 에러 바디(`{ errorType, message }`)의 `errorType` 은 `code` 로 싣고, kind 는 HTTP 상태 코드로 정한다(`shared/axios/create-axios.ts` 의 응답 에러 인터셉터, `kindFromStatus`). 브라우저·서버 인스턴스가 같은 변환을 쓴다.
- `retryable` 인 실패만 TanStack Query 가 1회 재시도한다(`shared/query/query-client.ts`).
- 4xx 성격은 사용자 쪽 문제라 warn, 시스템 문제는 error. 알림(알람)은 error 에만 건다.
- 종류를 추가할 때는 `app-error.ts` 의 유니온, `classify-error.ts` 의 문구·집합, `classify-error.test.ts` 를 같이 고친다.

## 3. 어디서 잡나

```
page.tsx → View(서버)          ← 첫 페이지 prefetch 실패는 여기서 던지지 않는다: 로그 + 쿼리 제거 → *ClientOnly 폴백
 └ SectionErrorBoundary       ← 영역 하나의 실패 (useSuspenseInfiniteQuery 실패, 다음 페이지 실패 포함)
     └ HydrationBoundary(서버 성공) 또는 *ClientOnly(서버 실패·브라우저 저장소) → Suspense
         └ Widget
app/error.tsx                 ← 영역 경계가 받지 못한 라우트 실패
app/global-error.tsx          ← root layout 자체의 실패 (provider·CSS 없이 그린다, 로그 없음)
app/not-found.tsx             ← 없는 경로
```

- `SectionErrorBoundary` 는 Next 의 `catchError`(next/error)로 만든다. 직접 만든 React 에러 경계와 달리 `redirect()`·`notFound()` 같은 프레임워크 신호를 가로채지 않는다.
- "다시 시도"는 `useQueryErrorResetBoundary().reset()` 으로 쿼리 에러를 지운 뒤 `retry()` 로 영역을 다시 그린다. reset 없이 retry 만 하면 캐시에 남은 에러가 그대로 다시 던져진다.
- 검색 결과 영역의 경계는 `key` 에 검색 조건을 넣는다. 다른 검색어로 검색하면 이전 실패 화면이 남지 않는다.
- 페이지 전체를 실패시키지 말고, 실패할 수 있는 데이터 영역마다 `SectionErrorBoundary` 를 둔다. 헤더·검색창은 결과 영역이 실패해도 그대로 쓸 수 있어야 한다.
- **서버 첫 페이지 실패**: `prefetchInfiniteQuery` 는 실패해도 던지지 않는다. `prefetchFirstPage` 가 상태를 보고 `logError`(`first page prefetch failed`, scope `book-search`)로 남긴 뒤 실패한 쿼리를 지우고 `SearchResultsClientOnly` 로 폴백한다. 실패를 dehydrate 해 넘기지 않고(기본 `dehydrate` 는 성공한 쿼리만), 브라우저가 프록시로 다시 받아 그래도 실패하면 그 영역 경계가 보여 준다.
- 경계는 실패를 `logError` 로 한 번 남긴다(`section failed`, `route failed`). 운영 환경에서 서버 컴포넌트 에러는 메시지가 가려지고 `digest` 만 오므로 digest 를 같이 남긴다.

## 4. 401 과 화면 처리

axios 인터셉터·프록시는 **분류만** 한다. 화면 표시·이동은 하지 않는다 — 어느 화면에서 어떤 맥락으로 불렸는지 모르기 때문이다.
이 앱에는 로그인이 없다. 401 은 서버의 `KAKAO_REST_API_KEY` 가 틀렸다는 뜻이라 사용자가 고칠 수 없다 — 영역 경계가 분류된 문구를 보여 주고, 원인은 로그의 `code`(`AccessDeniedError`)로 확인한다.

## 5. 사용자에게 알리기

- 토스트는 두지 않는다. 서버에 쓰는 동작(mutation)이 없고(찜·검색 기록은 브라우저 저장소), 조회 실패는 그 영역의 `SectionErrorBoundary` 가 `classifyError(error).message` 와 "다시 시도"로 보여 준다.
- 같은 실패를 두 곳에서 알리지 않는다. 서버 변경이 생겨 토스트가 필요해지면 `QueryClient` 의 `MutationCache.onError` 한 곳에 둔다.

## 6. 로거 (`shared/log`)

```ts
import { logger, logError } from '@/shared/log'

const log = logger.child('storage-store') // scope: app.storage-store
log.warn('stored value discarded', { key })
logError(log, 'section failed', error, { title }) // kind/status/code 만 뽑아 classify 결과의 레벨로
```

- `console` 은 `shared/log` 에서만 쓴다(eslint `no-console`).
- 서버에서는 JSON 한 줄(`{"time","level","scope","message",...}`)로 남긴다. 수집기가 그대로 파싱한다. 브라우저에서는 사람이 읽는 형태.
- **필드에는 원시값만.** 에러 객체·요청/응답 바디·헤더(인증 키)를 넣지 않는다. 에러는 `logError` 가 `errorKind/status/code` 만 뽑고, 계약 위반(ZodError)이면 틀린 경로(`contractPaths`)만 더한다 — 값은 남기지 않는다.
- 브라우저 저장값이 스키마와 달라 버릴 때도 값이 아니라 키만 남긴다(`shared/lib/storage-store.ts`).
- `debug` 는 운영 빌드에서 버린다.
- 외부 수집기(Sentry 등)를 붙일 때는 `writeLogLine()` 한 곳만 바꾼다. 화면 코드는 바뀌지 않는다.

## 7. 업스트림 프록시의 에러

`src/server/upstream.ts`:

- 모르는 업스트림, 허용 목록(`src/server/upstreams.ts`)에 없는 메서드·경로 → 업스트림을 부르지 않고 `404 {message}`
- 업스트림에 닿지 못함 → `502 {message}`, 시간 초과(`KAKAO_API_TIMEOUT_MS`) → `504 {message}`
- 업스트림 응답은 상태 코드와 바디를 그대로 전달한다(에러 바디 해석은 브라우저의 `kakaoAxios` 응답 인터셉터가 한다). 그래서 이 파일만 axios 인스턴스가 아니라 `fetch` 를 쓴다. 업스트림 5xx 는 error 로그를 남긴다.
- 시간 초과는 fetch 의 `TimeoutError` 로 구분한다(이 파일 안에서만).
- 업스트림 주소·원인 메시지·키는 응답에 싣지 않는다. 로그에만 분류와 경로를 남긴다.

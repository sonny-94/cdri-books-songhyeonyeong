# 데이터 흐름

## 1. 한눈에

```
공개 API (todos — main-axios, 절대 주소)
  요청 → page → views/TodosView (서버)
            ├ prefetch(todoQueries.list(filter))      ── todoRepository → todoApi → mainAxios ──► 업스트림 main
            └ <HydrationBoundary> → 섹션별 경계 → <TodoBoard/> (클라이언트, 진행 중인 요청을 이어받음)
  브라우저: 필터 변경·토글 → todoRepository → todoApi → mainAxios ──────────────────────────► 업스트림 main (CORS)

인증 API (me — auth-axios, 브라우저 전용)
  요청 → page → views/MeView (서버: 껍데기만, prefetch 없음)
            └ <MePanelClientOnly/> (next/dynamic ssr:false) → 브라우저에서 처음 받음
  브라우저: meRepository → meApi → authAxios → /api/proxy/auth/api/me ─► 프록시(쿠키→Authorization) ─► 업스트림 auth
```

## 2. 계층별 책임

| 계층           | 파일                                                                  | 책임                                                                                 | 하지 않는 것                                      |
| -------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------- |
| axios 인스턴스 | `shared/axios/create-axios.ts`, `<name>-axios.ts`, `envelopes.ts`     | `axios.create`(여기서만), 주소·타임아웃, 업스트림별 봉투 `unwrap`·`toError` 인터셉터 | 도메인 경로, 토스트·console, baseURL 을 보고 분기 |
| api            | `entities/x/api/x-api.ts`                                             | 인스턴스를 직접 import. URL·메서드·파라미터만. 반환 `unknown`                        | 검증, 변환, 에러 처리                             |
| repository     | `entities/x/repository/x-repository.ts`                               | 요청 zod 검증 → api 호출 → 응답 zod 검증 → 도메인 타입                               | 캐시, UI 상태, try/catch·로그                     |
| queries        | `entities/x/queries/x-queries.ts`                                     | 키 팩토리 `xKeys`, `xQueries.y(params)` — 인자에 인스턴스·repository 없음            | 직접 호출                                         |
| view           | `views/<screen>`                                                      | URL 읽기, (공개 API 만) 서버 prefetch, HydrationBoundary, 섹션 경계                  | 상호작용, 인증 API                                |
| widget/feature | `useSuspenseQuery(xQueries.y(...))`, mutation 은 `xRepository` 메서드 | 화면 상태, 낙관적 업데이트                                                           | 인스턴스·api 직접 사용                            |

엔드포인트 하나에 api 함수 하나, repository 메서드 하나. **api·repository·queries 는 엔드포인트가 있으면 항상 둔다**(호출·검증·키 관리 지점). 여러 엔드포인트를 묶는 로직은 feature 의 `model/`.

```ts
// entities/todo/api/todo-api.ts
export const todoApi = {
  list: (params: { done?: boolean }) => mainAxios.get('/api/todos', { params }),
  update: (id: number, body: { done: boolean }) => mainAxios.patch(`/api/todos/${id}`, body),
}

// entities/todo/repository/todo-repository.ts
export const todoRepository = {
  async getTodos(filter: TodoListFilter): Promise<Todo[]> {
    const params = todoListParamsSchema.parse({ done: filter.done ?? undefined }) // 요청 검증
    return todoListSchema.parse(await todoApi.list(params)) // 응답 검증
  },
}

// entities/todo/queries/todo-queries.ts
export const todoQueries = {
  list: (filter: TodoListFilter) =>
    queryOptions({
      queryKey: todoKeys.list(filter),
      queryFn: () => todoRepository.getTodos(filter),
    }),
}
```

**하지 않는 것**(다른 프로젝트에서 흔한 땜질):

- repository 마다 `try/catch` + `console.error` 로 요청 데이터 로깅 — 로그는 `logError` 가 분류해 한 곳에서 남기고 바디는 남기지 않는다.
- api 반환을 검증 없이 DTO 타입으로 선언(`axios.get<Dto>`) — 타입이 거짓말이 된다. 반환은 `unknown`, 검증은 repository 의 zod.
- 모르는 값을 `console.warn` 후 기본값으로 바꾸기 — 실패를 숨긴다. zod 가 contract 로 던진다.

## 3. API 도메인 두 종류

### 공개 API — 인스턴스 하나, 서버·브라우저 둘 다 직접

- 인스턴스: `shared/axios/<name>-axios.ts`, baseURL 은 절대 주소 `NEXT_PUBLIC_<NAME>_API_BASE_URL`(`shared/config/public-env.ts` — 빌드 때 값이 들어간다).
- 서버 view 가 prefetch 하고(스트리밍 SSR), 브라우저도 같은 인스턴스로 업스트림을 직접 부른다. **프록시를 거치지 않는다.**
- 업스트림이 fe origin 을 CORS 로 허용해야 한다(`CORS_ALLOWED_ORIGINS`, 공개 API 경로만).
- 인증 헤더를 붙이지 않는다. 인증이 필요한 엔드포인트는 공개 API 가 아니다.

### 인증 API — 브라우저 전용, 프록시가 토큰을 붙인다

- 인스턴스: `shared/axios/<name>-axios.ts`, baseURL `/api/proxy/<name>`(같은 출처). 서버에서 불리면 에러로 멈춘다(환경 경계 파일).
- 프록시 `src/app/api/proxy/[upstream]/[...path]` → `src/server/upstream.ts`: `src/server/upstreams.ts` 에 등록된 이름·허용 경로만 전달하고, `getAuthHeaders()`(httpOnly 쿠키 → `Authorization`)를 붙인다. 401 이면 `refreshPath` 로 갱신 후 1회 재시도, 갱신 실패면 쿠키를 지우고 401 그대로.
- **서버 prefetch 금지.** 인증 도메인 entity(api 가 `auth-axios` 를 쓰는 entity — eslint 가 폴더에서 자동 판별)를 서버 코드(app·views·src/server)에서 import 하면 lint 에러다. 서버용 인증 인스턴스는 없다.
- 화면: view 는 껍데기만 그리고, 데이터 영역은 `next/dynamic` 의 `ssr: false`(Next 공개 API)로 브라우저에서 처음 받는다 — `widgets/me-panel/MePanelClientOnly.tsx`. `useIsClient` 같은 게이트로 흉내 내지 않는다.
- 401 은 unauthorized 로 분류돼 영역이 "로그인이 필요합니다"를 보여 준다. 로그인 이동은 로그인 화면이 생기면 QueryCache 한 곳에서.

|             | 무엇을                                                                             | 어디서                                                |
| ----------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 토큰 보관   | httpOnly 쿠키(`access_token`, `refresh_token`). 브라우저 JS·axios 는 토큰을 모른다 | 로그인 응답을 받는 route handler 가 쿠키를 쓴다       |
| 헤더 만들기 | `getAuthHeaders()` — 쿠키 → `authorization: Bearer …`, 쿠키가 없으면 빈 객체       | `src/server/auth.ts` **한 곳**, 쓰는 곳은 프록시 하나 |
| 401         | 업스트림에 `refreshPath` 가 있으면 `refreshTokens()` 후 1회 재시도                 | `src/server/upstream.ts`                              |

테스트: `tests/auth-headers.test.ts`(프록시가 쿠키 토큰을 붙이는지, 요청마다 쿠키를 새로 읽는지, 401 갱신·재시도·실패), `e2e/me.spec.ts`(서버 HTML 에 인증 데이터 없음, 브라우저 요청에 토큰 없음).

**왜 서버는 자기 `/api` 를 부르지 않나.** 서버 컴포넌트가 `https://<host>/api/...` 를 부르면 ① 같은 서버로 HTTP 를 한 번 더 타고, ② host 를 요청 헤더(`host`, `x-forwarded-host`)에서 만들게 되는데 이 값은 위조할 수 있다 — SSRF 다. lint 가 `x-forwarded-*` 와 직접 `fetch`·`axios` 를 막는다.

**prefetch 를 빠뜨리면.** 공개 API 는 서버에서도 부를 수 있어서 서버 렌더 중 content 가 직접 받아 오지만, 그 결과가 클라이언트로 넘어가지 않아 브라우저가 같은 요청을 다시 한다. `e2e/streaming.spec.ts` ③(hydrate 뒤 요청 0건)이 잡는다. 게이트로 덮지 말고 prefetch 를 추가한다.

### 업스트림(도메인 인스턴스) 추가

`.claude/skills/new-upstream` 이 이 순서를 따른다.

1. **종류 정하기**: 인증 없이 부르는가(공개 API) / 사용자 토큰이 필요한가(인증 API).
2. **봉투 규약 확인**: 성공 표시, data 위치, 업무 실패 코드, 에러 응답 바디를 실제 응답으로 확인한다. 같으면 `codeMessageDataEnvelope` 재사용, 다르면 `shared/axios/envelopes.ts` 에 `Envelope`(`unwrap`, `toError`)를 만들고 `create-axios.test.ts` 처럼 테스트한다.
3. **인스턴스**: `shared/axios/<name>-axios.ts` 에 `createAxios({ baseURL, timeoutMs, envelope })`.
   - 공개 API: `publicEnv.<NAME>_API_BASE_URL`(public-env.ts 에 `process.env.NEXT_PUBLIC_<NAME>_API_BASE_URL` 를 글자 그대로 추가) + 업스트림 CORS.
   - 인증 API: baseURL `/api/proxy/<name>` + 서버 호출 가드(auth-axios 처럼) → `eslint.config.mjs` 의 `AUTH_AXIOS`·`ENV_BOUNDARY_FILES` 에 파일 추가 → `src/server/upstreams.ts` 에 `{ envelope, routes, refreshPath? }` 등록 → 서버 env `<NAME>_API_BASE_URL`·`<NAME>_API_TIMEOUT_MS`.
4. `.env.example`·배포 환경에 변수 추가. 워크스페이스면 `workspace.config.json` 의 fe `env` 에도.
5. entity 를 `new-entity` 로 만든다(api 가 새 인스턴스를 import).
6. `pnpm verify`(인증 API 면 `tests/auth-headers.test.ts` 에 케이스).

## 4. 응답 처리

업스트림 `main` 의 봉투:

```json
{ "code": "0000", "message": "SUCCESS", "data": { ... } }
```

| 상황                              | 어디서                    | 던지는 것 → `classifyError`                                                                                                               |
| --------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 2xx, 성공 봉투                    | 어댑터 `unwrap`           | (성공) data 만 돌려줌                                                                                                                     |
| 2xx, 업무 실패(`code !== "0000"`) | 어댑터 `unwrap`           | `AppError(business, code)` → business                                                                                                     |
| 2xx, 봉투가 아님(HTML·빈 바디)    | 어댑터 `unwrap`           | `ZodError` → contract                                                                                                                     |
| data 가 스키마와 다름             | repository `schema.parse` | `ZodError` → contract                                                                                                                     |
| 4xx/5xx                           | 어댑터 `toError`          | `AppError` — 업무 코드 우선(`main`: 1000 validation, 2000 not_found, 4100 unauthorized, 8000·9999 server, 8001 timeout), 없으면 상태 코드 |
| 시간 초과                         | axios                     | `AxiosError`(`ECONNABORTED`/`ETIMEDOUT`) → timeout                                                                                        |
| 연결 실패                         | axios                     | `AxiosError`(response 없음) → network                                                                                                     |

- 계약 위반을 로그에 남길 때 값은 남기지 않고 **틀린 경로만** 남긴다(`shared/log` 의 `logError` 가 ZodError 를 보고 `contractPaths` 필드로).
- 스키마는 처음엔 실제 응답보다 느슨하게(`.nullish()`) 시작하고, 실제 응답을 확인한 뒤 조인다.

## 5. 새 화면의 데이터 패턴 (기본): 스트리밍 SSR

**view 는 prefetch 를 기다리지 않고 시작만 한다 → 진행 중인 쿼리째 HydrationBoundary 로 넘긴다 → 섹션마다 에러 경계 + Suspense → 클라이언트 content 는 `useSuspenseQuery` 로 그 요청을 이어받아 읽기만.**
모든 화면이 이 한 가지 패턴을 쓴다. 껍데기(헤더·레이아웃·스켈레톤)는 업스트림을 기다리지 않고 바로 나가고, 섹션은 데이터가 도착한 순서대로 스트리밍된다.

```tsx
// app/todos/page.tsx — 껍데기 + view. 껍데기는 Suspense 밖이라 즉시 응답된다
export default function TodosPage({ searchParams }: PageProps<'/todos'>) {
  return (
    <main>
      <h1>할 일</h1>
      <Suspense fallback={<Skeleton label="불러오는 중" lines={4} />}>
        <TodosView searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

// views/todos/TodosView.tsx — 서버 컴포넌트
export async function TodosView({ searchParams }) {
  const filter = await parseTodoFilter(searchParams)
  prefetch(todoQueries.list({ done: true })) // 시작만 — await 하지 않는다
  prefetch(todoQueries.list(filter))
  return (
    <HydrationBoundary state={dehydrateServerQueries()}>
      <SectionErrorBoundary title="요약을 불러오지 못했습니다">
        <Suspense fallback={<Skeleton label="요약 불러오는 중" />}>
          <TodoSummary />
        </Suspense>
      </SectionErrorBoundary>
      <SectionErrorBoundary title="할 일 목록을 불러오지 못했습니다">
        <Suspense fallback={<Skeleton label="목록 불러오는 중" lines={3} />}>
          <TodoBoard />
        </Suspense>
      </SectionErrorBoundary>
    </HydrationBoundary>
  )
}

// widgets/todo-board — 'use client' content: 읽기만
const [filter] = useTodoFilter()
const deferredFilter = useDeferredValue(filter)
const { data } = useSuspenseQuery(todoQueries.list(deferredFilter))
```

| 부분         | 규칙                                                                                                                   | 이유                                                                                                        |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| QueryClient  | `shared/query` 의 `getQueryClient()` — 서버는 `React.cache` 로 요청마다 하나, 브라우저는 탭마다 하나. `staleTime` 60초 | 요청 간 캐시가 섞이지 않고, hydrate 직후 같은 데이터를 다시 받지 않는다                                     |
| dehydrate    | `shouldDehydrateQuery: q => defaultShouldDehydrateQuery(q) \|\| q.state.status === 'pending'` (QueryClient 기본값)     | 진행 중인 요청(promise)까지 클라이언트로 넘겨 이어받게 한다(TanStack v5 "streaming with server components") |
| prefetch     | `server/query.ts` 의 `prefetch(options)` — **await 하지 않는다**. 공개 API 도메인만(인증 API 는 lint 가 막는다)        | 셸이 업스트림을 기다리지 않는다                                                                             |
| 섹션         | 데이터 영역마다 `SectionErrorBoundary` > `Suspense(스켈레톤)`                                                          | 섹션별로 따로 도착·실패한다                                                                                 |
| content      | `useSuspenseQuery` 로 읽기만. 같은 쿼리 키를 써야 넘어온 요청을 찾는다(URL 상태는 같은 nuqs parser)                    | 서버·클라이언트가 같은 데이터로 렌더 → hydration 불일치 없음                                                |
| 키가 바뀔 때 | 필터·페이지처럼 클라이언트에서 키가 바뀌면 `useDeferredValue`(또는 `startTransition`)로 이전 화면을 유지               | 바뀔 때마다 스켈레톤이 깜빡이지 않는다                                                                      |

### await 할지 기준

| 경우                                                     | 방식                                                                                        | 화면 구조                                                                                                                                                                                              | 예시                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| **기본** — 로그인 뒤 화면·콘솔, 목록·대시보드, 부가 영역 | `prefetch(...)`(await 안 함) + pending dehydrate 스트리밍                                   | 서버 view 가 시작 → 클라이언트 content 가 `useSuspenseQuery` 로 이어받음. 섹션마다 Suspense                                                                                                            | `views/todos/TodosView.tsx`                                         |
| 데이터로 `notFound()`·`redirect()` 를 정한다             | `generateMetadata`(또는 page 최상단)에서 `await fetchOnServer(...)` (`src/server/query.ts`) | 서버 컴포넌트가 바로 그리는 읽기 전용 화면(기본 패턴과 다르다 — 클라이언트 content·HydrationBoundary 없음). 본문은 async 서버 컴포넌트(`TodoDetailBody`)로 분리해 Suspense 안에서 같은 조회로 스트리밍 | `views/todo-detail/get-todo-or-not-found.ts` 의 `getTodoOrNotFound` |
| `generateMetadata` 에 데이터가 필요하다                  | `await fetchOnServer(...)` — 같은 요청의 QueryClient 라 본문과 합쳐 업스트림 1회            | 위와 같음                                                                                                                                                                                              | 같은 page 의 `generateMetadata`                                     |

- **비JS 크롤러에 노출돼야 하는 본문**: 스트리밍된 섹션은 문서 끝의 숨김 조각(`<div hidden id="S:…">`) + 인라인 JS 로 제자리에 들어가므로 JS 를 실행하지 않는 크롤러는 못 볼 수 있다. 측정해 보면(docs/performance.md ⑤):
  - Next 가 `htmlLimitedBots`(네이버 Yeti 등 비JS·제한적 봇)에게 **막고 기다리는 것은 메타데이터뿐**이다. 본문이 `generateMetadata` 와 **같은 조회**를 쓰면 메타데이터를 기다리는 동안 본문 데이터도 준비돼 그 봇에게는 제자리로 간다(상세 예시).
  - 메타데이터와 무관한 섹션은 그 봇에게도 스트리밍된다(목록 예시 — Yeti 도 숨김 조각). Googlebot 은 htmlLimitedBots 가 아니고 JS 를 실행하므로 스트리밍을 받는다.
  - 그래서 **비JS 크롤러에 꼭 노출해야 하는 본문만**: `generateMetadata` 와 같은 조회를 쓰게 하거나, 그 본문을 Suspense 밖에 둔다(page 최상단에서 await — 모든 UA 에서 제자리, 대신 그 페이지의 첫 바이트가 그 조회를 기다린다). 그 밖의 섹션은 스트리밍 그대로.
  - **측정 방법**: 운영 빌드(`next build && next start`)에 `curl -A "<봇 UA>"` 로 받아 본문 문자열이 숨김 조각(`<div hidden id="S:`) 앞(제자리)인지 뒤(스트리밍)인지 본다. UA: Yeti `Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)`, Googlebot `Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)`, 일반 Chrome. 지연은 mock-api 의 `MOCK_API_DELAY_MS` 로 넣는다.
- **상세 예시(`app/todos/[id]/page.tsx`)의 목적은 404 판단 + 메타데이터**다. `generateMetadata` 가 `getTodoOrNotFound` 로 await 하고, 본문(`TodoDetailBody`, async 서버 컴포넌트)은 Suspense 안에서 같은 조회를 쓴다(업스트림 1회).
- **상태 코드는 User-Agent 에 따라 다르다**(운영 빌드 + curl):
  - htmlLimitedBots 봇(Yeti 등): 메타데이터를 기다린 뒤 응답이 시작되므로 `generateMetadata` 의 `notFound()` 가 **404** 를 낸다.
  - 일반 브라우저·Googlebot: 메타데이터까지 스트리밍해 상태가 먼저 200 으로 나간다 → not-found 화면 + `noindex`(검색에서는 빠진다).
  - 브라우저에도 진짜 404 가 필요하면(분석·규정) 본문을 Suspense 밖에 두거나(page 최상단에서 await — 모든 UA 404), `src/proxy.ts` 에서 가볍게 존재를 먼저 확인한다.
- **prefetch 링크**: 상세 같은 동적 페이지(loading 경계 없음)는 `<Link>` 의 기본 prefetch 가 미리 렌더(=업스트림 호출)한다. 목록처럼 링크가 많은 곳에서는 `prefetch={false}`(예: `entities/todo/ui/TodoItem`). docs/performance.md ④.
- 메타데이터와 본문이 같은 조회를 쓸 때만 "params 검증 → `fetchOnServer`" 를 함수 하나로 묶어 둘이 함께 쓴다(같은 요청의 QueryClient 라 업스트림 1회). 그 함수는 view 슬라이스의 `.ts` 에 둔다(`views/todo-detail/get-todo-or-not-found.ts`).

**실패 처리 — 그 섹션의 에러 경계가 받는다(한 가지 방식).**
서버에서 시작한 요청이 실패하면 `prefetch` 가 서버 로그를 남기고, 실패한 promise 가 그대로 클라이언트로 넘어가 content 의 `useSuspenseQuery` 가 던진다 → 그 섹션의 `SectionErrorBoundary` 만 실패 화면이 된다(다른 섹션·껍데기는 그대로).

- 넘어온 에러는 TanStack 기본대로 **가려진다**(`shouldRedactErrors` 기본값 — 서버 에러 내용을 브라우저로 보내지 않는다). 그래서 첫 실패 화면은 일반 문구다. 원인은 서버 로그(`prefetch failed`, kind·status·code)로 본다.
- 서버 렌더가 그 섹션을 그리는 중에 실패가 도착하면, React 는 그 Suspense 경계를 브라우저 렌더로 넘기고 콘솔에 #419("could not finish this Suspense boundary", 복구 가능한 에러)를 보고한다. 에러 경계는 서버 렌더 중 에러를 받을 수 없어서 생기는 정상 동작이고, 브라우저에서 같은 경계가 실패 화면을 그린다. e2e 는 이 경우에만 #419 를 허용한다.
- "다시 시도"는 쿼리 에러를 지우고 브라우저에서 같은 인스턴스로 다시 받는다. 이때부터는 분류된 문구가 나온다.
- 로그인이 필요한 화면의 401 은 unauthorized 로 분류된다. 로그인 이동은 `proxy.ts` 또는 QueryCache 한 곳에서(docs/errors-and-logging.md §4).

**금지**

- `await prefetch(...)` 로 모든 데이터를 기다린 뒤 그리기 — 가장 느린 업스트림이 첫 바이트를 막는다.
- SSR 중 클라이언트 컴포넌트가 데이터를 받게 두고 `useIsClient`·`useIsMounted`·`useCanRenderQuery` 같은 "클라이언트에서만 그리기" 게이트로 덮기 — lint(`no-restricted-syntax`)가 막는다.
- 서버가 자기 `/api` 를 HTTP 로 부르기 — 공개 API 인스턴스의 절대 주소로 업스트림 직접.
- `useQuery` + `isLoading` 분기, content 에서 `useEffect` 로 다시 받기.

측정값(지연을 넣었을 때 껍데기·섹션 도착 시각, hydrate 후 재요청 수, 이동별 업스트림 호출 수)은 `docs/performance.md`. `.claude/skills/new-screen` 이 이 순서를 따른다.

## 6. 쿼리 키와 무효화

```ts
export const todoKeys = {
  all: ['todos'] as const,
  lists: () => [...todoKeys.all, 'list'] as const,
  list: (filter) => [...todoKeys.lists(), filter] as const,
}
```

- 키는 entity 에만 정의한다. feature 가 키 배열을 직접 쓰면 무효화 범위가 어긋난다.
- `http` 는 키에 넣지 않는다. 서버에서 가져온 데이터와 브라우저에서 가져온 데이터가 같은 캐시 항목이어야 hydrate 가 맞는다.
- mutation 은 성공·실패와 상관없이 `onSettled` 에서 `xKeys.all` 을 무효화해 서버 값으로 다시 맞춘다.

## 7. 낙관적 업데이트 (요청 단위)

`features/toggle-todo/hooks/use-toggle-todo.ts`:

1. `onMutate` — 진행 중인 목록 요청을 취소하고(늦게 온 응답이 낙관적 값을 덮지 않게), **그 항목만** 바꾼다. 이전 값을 context 로 돌려준다.
2. `onError` — **그 항목만** 이전 값으로 되돌린다.
3. `onSettled` — 서버 값으로 다시 맞춘다.

목록 전체를 스냅샷해 되돌리지 않는 이유: 토글 두 개가 동시에 진행 중일 때 하나가 실패하면, 전체 스냅샷 롤백은 성공한 다른 토글까지 지운다.
실패 토스트·로그는 각 mutation 이 아니라 `shared/query` 의 `MutationCache.onError` 가 한 곳에서 한다.

## 8. URL 상태

- URL 상태는 **nuqs** 로만 읽고 쓴다. `window.history.pushState/replaceState` 직접 호출, `history.state` 조작은 lint 가 막는다.
- parser 는 feature 의 `model/` 에 하나만 두고, 서버는 `createLoader`, 클라이언트는 `useQueryStates` 로 **같은 parser** 를 쓴다.
  같은 parser 여야 서버가 prefetch 한 키와 클라이언트가 읽는 키가 같다. 다르면 hydrate 된 데이터를 못 찾거나 hydration 불일치가 난다.
- 잘못된 값은 parser 에서 정규화한다(`?done=abc` → `null`). 화면 코드에서 방어하지 않는다.
- 필터처럼 뒤로 가기로 되돌아가야 하는 상태는 `history: 'push'`.

> 배경: "URL 을 바꾼 뒤 새로고침하면 hydration 경고가 난다"를 Next 내부 history 상태를 지우는 코드로 덮은 사례가 있다.
> 원인은 서버와 클라이언트가 URL 을 다르게 읽은 데 있었다. 같은 parser 를 쓰고, `e2e/todos.spec.ts` 가 "필터 → 새로고침 → 뒤로 가기"에서 콘솔 에러가 없는지 확인한다.

## 9. 환경 변수

| 변수                            | 범위                          | 정의                                                      |
| ------------------------------- | ----------------------------- | --------------------------------------------------------- |
| `NEXT_PUBLIC_MAIN_API_BASE_URL` | 서버·브라우저(빌드 때 들어감) | 공개 API `main` 주소 — `shared/config/public-env.ts`      |
| `AUTH_API_BASE_URL`             | 서버                          | 인증 API `auth` 주소(프록시가 부름) — `src/server/env.ts` |
| `AUTH_API_TIMEOUT_MS`           | 서버                          | 인증 API 타임아웃(기본 5000)                              |

업스트림을 추가하면 공개 API 는 `NEXT_PUBLIC_<NAME>_API_BASE_URL`, 인증 API 는 `<NAME>_API_BASE_URL`·`<NAME>_API_TIMEOUT_MS` 가 늘어난다(§3).

- `process.env` 는 두 파일에서만 읽고 zod 로 검증한다(lint). 틀리면 어떤 키가 틀렸는지 알려 주며 실패한다.
  - `src/server/env.ts` — 서버 전용(인증 업스트림 주소). 함수 안에서 읽어 빌드 때는 필요 없다.
  - `src/shared/config/public-env.ts` — `NEXT_PUBLIC_*`(공개 API 주소). Next 는 `process.env.NEXT_PUBLIC_X` 를 **글자 그대로** 써야 빌드 때 치환하므로 키를 하나씩 적는다. **빌드 환경에 있어야 한다.**
- 비밀은 절대 `NEXT_PUBLIC_` 에 넣지 않는다.
- 로컬 값은 `.env.local`(git 무시). 예시는 `.env.example`.

## 10. 새 엔드포인트 추가 순서

1. `entities/x/model` 에 요청·응답 zod 스키마·타입
2. `entities/x/api` 에 호출 함수 — 도메인 인스턴스(`shared/axios/<name>-axios`)를 직접 import, 반환 unknown
3. `entities/x/repository` 에 메서드 — 요청 `parse` → api → 응답 `parse`(순수 로직이 있으면 단위 테스트)
4. `entities/x/queries` 에 키·`xQueries.y(params)`(조회) / 흐름이 있으면 feature `hooks` 에 useMutation(변경)
5. 인증 API 면 `src/server/upstreams.ts` 의 그 업스트림 `routes` 에 추가
6. 공개 API 이고 서버 첫 렌더에 필요하면 view 에서 `prefetch(xQueries.y(...))`(await 하지 않음, §5)

`.claude/skills/new-entity` 가 이 순서를 따른다.

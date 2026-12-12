# AGENTS.md — 작업 규칙

이 파일은 사람과 AI 에이전트(Claude Code, Codex 등)가 이 저장소에서 지킬 규칙이다.
규칙마다 **이유**를 붙였다. 이유를 알면 규칙이 맞지 않는 상황을 알아볼 수 있고, 그때는 규칙을 우회하지 말고 고치자고 제안한다.

자세한 설명은 `docs/`에 있다. 이 파일은 요약이고, 둘이 다르면 **코드와 lint 설정이 정답**이며 문서를 고친다.

| 문서                         | 내용                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| `docs/architecture.md`       | 레이어, 폴더 규칙, import 방향과 그 강제 방법                                                   |
| `docs/data-flow.md`          | axios 인스턴스 → repository(zod) → queries → UI, 서버/브라우저 데이터 경로, URL 상태, 환경 변수 |
| `docs/errors-and-logging.md` | 에러 분류, 에러 경계, 토스트, 로거                                                              |
| `docs/conventions.md`        | 컴포넌트·파일 이름·TypeScript·import 정렬 규칙(전부 lint 로 강제)                               |
| `docs/rules.md`              | "정석대로" 규칙, 금지 패턴과 이유, 우회 절차                                                    |
| `docs/performance.md`        | 스트리밍 SSR 측정값(TTFB, 섹션 도착, 재요청, 이동별 업스트림 호출)                              |
| `docs/testing.md`            | 검증 명령, 단위·규칙·e2e 테스트 작성법                                                          |
| `docs/tooling.md`            | 의존성 설치 정책, 훅, CI                                                                        |
| `context/`                   | 이 프로젝트 고유의 제품 설명·결정 기록·기능 문서                                                |

## 명령

```bash
pnpm dev          # 업스트림 주소(NEXT_PUBLIC_MAIN_API_BASE_URL 등)가 없으면 mock-api(4010)를 같이 띄운다
pnpm verify       # typecheck → lint(eslint+구조+우회표식) → test → knip. 완료 기준
pnpm e2e          # Playwright. 콘솔 에러·hydration 경고가 하나라도 나면 실패
pnpm build
```

**작업 완료 = `pnpm verify` 가 exit 0.** UI 를 바꿨으면 `pnpm e2e` 도. 출력의 마지막 줄이 아니라 exit code 로 판단한다.

## 레이어 (위 → 아래로만 import)

```
app → views → widgets → features → entities → shared
                 server  (app·views 만 import, server 는 shared 만 import)
```

| 레이어                  | 두는 것                                                                                                             | 두지 않는 것                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `app/`                  | 라우팅 파일(page, layout, error, route.ts…)만. 조립만 한다                                                          | 화면 로직, 데이터 호출       |
| `views/<screen>/`       | 화면 하나. **서버 컴포넌트**. URL 읽기 → prefetch → HydrationBoundary                                               | `'use client'`               |
| `widgets/<name>/`       | 여러 feature·entity 를 조합한 화면 영역. 루트 `<Name>.tsx` = container, `ui/` = props 만                            | 다른 widget import           |
| `features/<verb-noun>/` | 사용자 행동 하나(토글, 필터). `ui/ hooks/ model/` + 루트 container `<Name>.tsx`                                     | 다른 feature import          |
| `entities/<domain>/`    | 도메인 데이터. `model/ api/ repository/ queries/ ui/` — api(호출)·repository(zod)·queries(키)는 엔드포인트마다 항상 | 상호작용, 다른 entity import |
| `shared/`               | 도메인을 모르는 공용 코드(axios 인스턴스, config, error, log, query, ui)                                            | 도메인 용어                  |
| `server/`               | 서버 전용(env, prefetch, 프록시 upstream·upstreams, auth). 모든 파일이 `import 'server-only'`                       | 브라우저에서 쓰일 코드       |

- 슬라이스 밖에서는 **barrel(`index.ts`)로만** import 한다. 이유: 내부 파일 경로에 기대면 슬라이스 안을 고칠 때 밖이 깨진다.
- 상대 경로로 슬라이스 밖을 가리키지 않는다. 이유: alias 규칙을 우회하는 가장 흔한 길이다.
- 이 규칙은 `eslint.config.mjs` + `eslint/local-plugin.mjs` + `scripts/check-structure.mjs` 가 막는다. **lint 가 실패하면 규칙을 끄지 말고 파일을 옮기거나 import 를 고친다.**

## 데이터 흐름

```
shared/axios/create-axios.ts   axios.create 는 여기서만. 업스트림별 봉투 unwrap·에러 분류 인터셉터
shared/axios/<name>-axios.ts   도메인 인스턴스: main-axios(공개 API), auth-axios(인증 API, 브라우저 전용)
entities/x/api                 인스턴스를 직접 import. URL·메서드·파라미터만, 반환 unknown
entities/x/repository          요청 zod 검증 → api → 응답 zod 검증 → 도메인 타입
entities/x/queries             xKeys + xQueries.y(filter) (인자에 인스턴스·repository 없음)
views                          prefetch(xQueries.y(...))  ← 공개 API 만. 서버가 업스트림을 직접 부른다
widgets/features               useSuspenseQuery(xQueries.y(...)), mutation 은 xRepository 메서드
```

**API 도메인은 두 종류다** (docs/data-flow.md §3).

|               | 공개 API (예: todos, `main-axios`)                   | 인증 API (예: me, `auth-axios`)                                         |
| ------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| 인스턴스      | 절대 baseURL 하나(`NEXT_PUBLIC_<NAME>_API_BASE_URL`) | `/api/proxy/<name>` — 브라우저 전용                                     |
| 서버 prefetch | O (스트리밍 SSR)                                     | **X** — 서버 코드(app·views·src/server)에서 import 하면 lint 에러       |
| 브라우저 호출 | 업스트림 직접(업스트림이 CORS 허용)                  | 같은 출처 프록시 → 프록시가 쿠키 토큰을 붙임(401 refresh 1회)           |
| 화면          | view 에서 prefetch → content 가 이어받음             | `next/dynamic` `ssr:false` 로 브라우저에서 처음 받음(Suspense 스켈레톤) |

- **서버에서 자기 자신의 `/api` 를 HTTP 로 부르지 않는다.** 이유: 네트워크를 한 번 더 타고, 요청 헤더로 주소를 만들면 SSRF 가 된다. 공개 API 는 인스턴스의 절대 주소로 직접 부른다.
- **서버용 인증 인스턴스는 없다.** 토큰은 프록시만 다룬다(`src/server/auth.ts` 의 `getAuthHeaders()` 한 곳). repository·api 에 토큰을 인자로 넘기지 않는다. 브라우저 axios 에는 토큰 처리가 없다.
- axios 는 `shared/axios`·`shared/error` 밖에서 import 하지 않는다. 인스턴스는 `entities/*/api` 에서만 import 한다(lint).
- `typeof window`·`baseURL` 을 보고 갈라지는 분기를 두지 않는다. 인스턴스가 도메인을 나눈다.
- 인터셉터는 분류만 한다. 토스트·console·로그인 이동은 QueryCache/MutationCache·화면에서.
- **빈 전달 레이어를 만들지 않는다.** feature 훅(유즈케이스 훅)은 흐름 로직이 있을 때만 만든다 — 낙관적 업데이트·롤백, 중복 실행 방지, 여러 쿼리 조합, 정책 판단(예: URL 상태의 parser·history 정책 고정). 단순 조회는 content 에서 `useSuspenseQuery(xQueries.y(...))` 를 바로 쓴다. 인자를 그대로 넘기기만 하는 훅·함수·파일은 만들지 않는다. 반대로 엔드포인트가 있으면 repository(호출 + zod 검증)와 queries(키·queryOptions)는 **항상** 둔다 — 검증·키 관리 지점이라 생략하지 않는다. 예: 단순 조회 `widgets/todo-summary`, 흐름이 있는 훅 `features/toggle-todo/hooks/use-toggle-todo.ts`.
- **Pure UI**: 화면을 가르는 앱 상태(서버 데이터, URL 상태, 역할·플래그)는 섹션 container(views, widgets·features 슬라이스 루트 `<Name>.tsx`)에서만 읽는다. `ui/` 컴포넌트는 props 만 받고, 자기 상태(열림·입력값)만 `useState`, 사용자 행동은 콜백 props 로 알린다. `ui/` 의 조회·mutation 훅과 entity queries·api·repository import 는 lint 가 막는다. 표시 조건 계산이 쌓이면 `to<Name>ViewModel(state)` 순수 함수로 꺼내 단위 테스트한다(docs/architecture.md §7).
- **화면 패턴은 하나**: 서버(view)에서 prefetch 시작 → `HydrationBoundary` → 섹션별 경계 → 클라이언트 content 는 `useSuspenseQuery` 로 이어받아 읽기만(docs/data-flow.md §5). QueryClient 는 `getQueryClient()`(서버: 요청마다, 브라우저: 탭마다 하나). 클라이언트에서 키가 바뀌면 `useDeferredValue` 로 이전 화면 유지. `useIsClient`·`useCanRender*` 같은 렌더 게이트로 SSR 문제를 덮지 않는다(lint).
- **await 는 예외**: 데이터로 `notFound()`/`redirect()` 를 정할 때, `generateMetadata` 에 데이터가 필요할 때만 `await fetchOnServer(...)`(같은 요청 QueryClient — 메타데이터와 본문이 업스트림 1회). 비JS 크롤러에 꼭 노출해야 하는 본문만 generateMetadata 와 같은 조회를 쓰게 하거나 Suspense 밖에 둔다(htmlLimitedBots 봇에게 Next 가 기다리는 것은 메타데이터뿐 — docs/data-flow.md §5 측정). 나머지는 스트리밍(docs/data-flow.md §5 표). 예: `src/app/todos/[id]/page.tsx`(목적: 404 판단 + 메타데이터) + `views/todo-detail`(본문 `TodoDetailBody` 는 async 서버 컴포넌트로 Suspense 안, 같은 조회 `getTodoOrNotFound`).
- **스트리밍 SSR**: view 는 `prefetch` 를 **await 하지 않고 시작만** 한다. 진행 중인 쿼리째 넘기고, 섹션마다 `SectionErrorBoundary` > `Suspense` 로 감싼다. 서버 요청 실패는 그 섹션의 경계가 받는다. prefetch 를 빠뜨리면 브라우저가 같은 요청을 다시 한다(e2e ③ 이 잡는다).
- 봉투는 응답 인터셉터가 그 업스트림의 어댑터(`shared/axios/envelopes.ts` 의 `unwrap`/`toError`)로 벗긴다(업무 실패 → business, 모양이 다르면 contract). repository 는 요청과 응답을 **zod 로 검증**한다. 화면은 검증된 타입만 받는다.
- 쿼리 키 뿌리는 entity 의 `xKeys` 에만 둔다. mutation 은 `xKeys.all` 을 무효화한다.
- `useQuery` 대신 `useSuspenseQuery`. 로딩은 `<Suspense>`, 실패는 `SectionErrorBoundary`.
- mutation 은 **요청 단위 낙관적 업데이트**: 바꾼 항목만 바꾸고, 실패하면 그 항목만 되돌린다(`features/toggle-todo`).
- URL 상태는 **nuqs** 로만. parser 는 feature `model/` 에 하나 두고 서버(loader)와 클라이언트(hook)가 같이 쓴다. `window.history` 를 직접 만지지 않는다.
- **인증 토큰은 httpOnly 쿠키에만.** 헤더는 `src/server/auth.ts` 의 `getAuthHeaders()` 한 곳에서 만들고 프록시만 쓴다. 401 갱신·재시도도 프록시가 한다.
- 환경 변수는 `src/server/env.ts`(서버 전용)와 `src/shared/config/public-env.ts`(NEXT_PUBLIC)에서만 읽는다(zod 검증). 비밀을 `NEXT_PUBLIC_` 에 넣지 않는다.

## 에러·로그

- 종류 판단은 `classifyError` 하나(axios 에러·ZodError·AppError 를 같은 kind 로). 메시지 문자열로 종류를 맞히지 않는다.
- 영역 실패는 `SectionErrorBoundary`(Next `catchError` 기반)가, 라우트 실패는 `app/error.tsx` 가 받는다.
- mutation 실패의 로그·토스트는 `shared/query` 의 MutationCache 한 곳에서만. 각 mutation 은 롤백만 한다.
- `console` 은 `shared/log` 에서만. 로그 필드엔 원시값만 — 에러 객체, 요청/응답 바디, 헤더를 넣지 않는다.

## 코드 스타일 (docs/conventions.md, 전부 lint)

- `.tsx` 하나에 컴포넌트 하나(보조 컴포넌트도 같은 폴더의 별도 파일). `.tsx` 는 컴포넌트만 export — 상수·훅·store 는 `.ts`.
- `ui/`·`views/`·슬라이스 루트 container 의 `.tsx` 는 PascalCase, 파일 이름 = export 하는 컴포넌트 이름. `.ts` 와 슬라이스 폴더는 kebab-case.
- named export 만(Next 특수 파일만 default). `any`·`@ts-ignore` 금지. `import type`. 처리하지 않은 promise 금지. union switch 는 빠짐없이.
- **이름**: 함수는 동사 + 대상 + 실패 동작(`getTodoOrNotFound`, `parseTodoFilter`, `createQueryClient`). `load`·`handle`·`process`·`make` 같은 모호한 동사와 `Data`·`Info`·`Util` 접미사는 lint 가 막는다. 표: docs/conventions.md §5.
- 접근성은 jsx-a11y recommended. import 순서는 simple-import-sort(`eslint --fix`).

## 정석대로 개발한다 (docs/rules.md)

1. **근본 원인을 고친다.** 증상이 난 곳에 조건문을 덧대지 않는다. 고치기 전에 같은 함수를 부르는 곳을 모두 찾고, 공통 지점에서 한 번 고친다.
2. **프레임워크 내부 동작에 기대지 않는다.** `next/dist/*`, `window.next`, `history.state` 조작, 비공개 필드 금지. 공개 API 로 안 되면 먼저 프레임워크 문서(`node_modules/next/dist/docs/`)를 읽는다.
3. **죽은 코드·중복을 남기지 않는다.** 안 쓰는 export·파일·의존성은 knip 이 실패시킨다. 같은 판단(redirect, 권한 검사)은 한 곳에서만 한다. redirect 는 `src/proxy.ts` 한 곳.
4. **우회가 정말 불가피하면** 이슈를 만들고, 우회 코드 바로 위에 이유와 링크를 적는다:
   ```ts
   // WORKAROUND(https://github.com/org/repo/issues/123): 라이브러리 X 의 타입 정의 오류. 1.2 릴리스 후 제거
   ```
   `eslint-disable`, `@ts-expect-error`, `as unknown as` 는 이 표식이 없으면 `pnpm lint` 가 실패한다. `@ts-ignore`, `any` 는 금지.
5. **땜질 신호는 lint 가 막는다**: `window.history`·`History.prototype`, Next 내부 식별자(`__NEXT*`, `__PRIVATE_NEXTJS*`), 공용 코드의 `typeof window`/`isServer`, `setTimeout(fn, 0)`·임의 지연, 빈 catch·`.catch(() => {})`, non-null `!`, `@ts-ignore`. `suppressHydrationWarning` 은 WORKAROUND 표식 필수. lint 가 못 보는 것(증상 위치 수정, 판단 중복, 테스트를 현재 동작에 맞춤)은 Stop 훅의 리뷰 게이트가 막는다(docs/rules.md).
6. **lint·테스트를 통과시키려고 규칙을 끄거나 테스트를 약하게 만들지 않는다.** 규칙이 틀렸다고 생각하면 이유를 적어 사람에게 제안한다.

## 커밋

- `type(scope): 요약` (feat, fix, refactor, test, docs, chore). 본문에 **왜** 바꿨는지.
- `git add -A`/`git add .` 금지 — 내가 바꾼 파일만 명시해 올린다. 이유: 다른 작업의 변경·비밀 파일이 섞인다.
- 문서가 코드와 달라지면 같은 커밋에서 문서를 고친다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

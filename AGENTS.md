# AGENTS.md — CERTICOS BOOKS 작업 규칙

CERTICOS BOOKS 는 카카오 다음 책 검색 API 로 책을 검색하고 찜하는 Next.js 앱이다(화면: 도서 검색 `/`, 내가 찜한 책 `/wishlist`).
이 파일은 사람과 AI 에이전트(Claude Code, Codex 등)가 이 저장소에서 지킬 규칙이다.
규칙마다 **이유**를 붙였다. 이유를 알면 규칙이 맞지 않는 상황을 알아볼 수 있고, 그때는 규칙을 우회하지 말고 고치자고 제안한다.

자세한 설명은 `docs/`에 있다. 이 파일은 요약이고, 둘이 다르면 **코드와 lint 설정이 정답**이며 문서를 고친다.

| 문서                         | 내용                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `docs/architecture.md`       | 레이어, 폴더 규칙, 실제 슬라이스, import 방향과 그 강제 방법                   |
| `docs/data-flow.md`          | 카카오 프록시 → axios 인스턴스 → repository(zod) → queries → UI, URL 상태, env |
| `docs/errors-and-logging.md` | 에러 분류, 에러 경계, 로거                                                     |
| `docs/conventions.md`        | 컴포넌트·파일 이름·TypeScript·import 정렬 규칙(전부 lint 로 강제)              |
| `docs/rules.md`              | "정석대로" 규칙, 금지 패턴과 이유, 우회 절차                                   |
| `docs/performance.md`        | 성능 관련 측정·결정                                                            |
| `docs/testing.md`            | 검증 명령, 단위·규칙·e2e 테스트 작성법                                         |
| `docs/tooling.md`            | 런타임, 의존성 설치 정책, Claude Code 설정, git 훅                             |
| `context/`                   | 제품 설명·결정 기록·기능 문서                                                  |

## 명령

```bash
cp .env.example .env   # KAKAO_REST_API_KEY 에 카카오 REST API 키를 넣는다(서버 전용, 없으면 검색 요청이 실패한다)
npm run dev            # http://localhost:3000
npm run verify         # typecheck → lint(eslint + 구조 검사 + 우회 표식) → vitest → knip. 완료 기준
npm test               # vitest 만
npm run e2e            # Playwright(가짜 카카오 서버 e2e/fake-kakao.mjs + build + start, 실제 키 불필요). 처음 한 번: npx playwright install chromium-headless-shell
npm run build
npm run format         # prettier --write .
```

Node ≥ 22(`.nvmrc`), npm(Node 에 포함). 의존성 버전은 `package-lock.json` 에 고정한다.

**작업 완료 = `npm run verify` 가 exit 0.** UI 를 바꿨으면 `npm run e2e` 도. 출력의 마지막 줄이 아니라 exit code 로 판단한다.

## 레이어 (위 → 아래로만 import)

```
app → views → widgets → features → entities → shared
```

| 레이어                  | 두는 것                                                                                                                                                                                                     | 두지 않는 것                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `app/`                  | 라우팅 파일(page, layout, error, not-found, route.ts…)만. **서버 쪽 조립**: page 가 URL 을 읽어 첫 데이터를 prefetch 하고 `HydrationBoundary` 안에 view 하나를 그린다. layout 은 헤더(`AppHeader`)를 그린다 | 화면 로직                    |
| `views/<screen>/`       | 화면 하나. **클라이언트 조립**(`'use client'`). 제목을 그리고 features 를 영역에 배치한다. feature 끼리 이어 줄 것(찜 버튼, 페이지 수 기록)은 slot·콜백 props 로 넘긴다(`book-search`, `wishlist`)          | `kakao-server-axios` import  |
| `widgets/<name>/`       | 여러 화면에서 그대로 쓰는 큰 독립 블록(헤더 같은). 지금은 `app-header` 하나                                                                                                                                 | 다른 widget import           |
| `features/<verb-noun>/` | 사용자 행동 하나. `ui/ hooks/ model/` + 루트 container `<Name>.tsx`(`search-books`, `browse-search-results`, `browse-wishlist`, `toggle-wishlist`)                                                          | 다른 feature import          |
| `entities/<domain>/`    | 도메인 데이터. `model/ api/ repository/ queries/ ui/`(`book`)                                                                                                                                               | 상호작용, 다른 entity import |
| `shared/`               | 도메인을 모르는 공용 코드(axios, error, log, query, hooks, lib, ui, providers). 서버 카카오 인스턴스·env(`shared/axios/kakao-server-axios.ts`, `import 'server-only'`, app 만 import)                       | 도메인 용어                  |

- 슬라이스 밖에서는 **barrel(`index.ts`)로만** import 한다. 이유: 내부 파일 경로에 기대면 슬라이스 안을 고칠 때 밖이 깨진다.
- 상대 경로로 슬라이스 밖을 가리키지 않는다. 이유: alias 규칙을 우회하는 가장 흔한 길이다.
- 이 규칙은 `eslint.config.mjs` + `eslint/local-plugin.mjs` + `scripts/check-structure.mjs` 가 막는다. **lint 가 실패하면 규칙을 끄지 말고 파일을 옮기거나 import 를 고친다.**

## 데이터 흐름

외부 API 는 카카오 Open API 하나다. 검색 결과 **첫 페이지는 서버가 카카오를 직접** 불러 HTML 에 넣고, 다음 페이지·새 검색은 **브라우저 → 프록시**로 받는다(docs/data-flow.md).

```
서버(첫 페이지)  app/page.tsx                       URL → parseBookSearchParams → toBookSearchFilter
                                                     infiniteQuery(bookQueries.search(filter, getServerKakaoApi()))
                 src/shared/axios/kakao-server-axios.ts             KAKAO_API_BASE_URL 로 직접, getKakaoServerConfig().headers 를 헤더로
                 성공 → <HydrationBoundary><BookSearchView/>, 실패 → 던짐 → app/error.tsx
브라우저(이후)   → /api/kakao/v3/search/book         app/api/kakao/[...path]/route.ts (GET 만)
                                                     허용 경로(ALLOWED_PATHS) 확인, Authorization: KakaoAK <키> 를 붙여 전달
shared/axios/create-axios.ts                 axios.create 는 여기서만. 카카오 에러 바디 → AppError 인터셉터(성공 바디는 그대로)
shared/axios/kakao-axios.ts                  브라우저 인스턴스. baseURL /api/kakao(브라우저 전용)
entities/book/api                            bookApi.search(params, http = kakaoAxios). URL·메서드·파라미터만, 반환 unknown
entities/book/repository                     요청 zod 검증 → api → 응답 zod 검증 → 도메인 타입(Book)
entities/book/queries                        bookKeys + bookQueries.search(filter, http?) (서버·브라우저 같은 키)
features/browse-search-results               useSuspenseInfiniteQuery(bookQueries.search(filter))
```

- **REST API 키는 서버 env 에만.** `KAKAO_REST_API_KEY` 는 `src/shared/axios/kakao-server-axios.ts` 가 읽고, 헤더는 `src/shared/axios/kakao-server-axios.ts` 의 `getKakaoServerConfig().headers` 한 곳에서 만들어 프록시와 서버 인스턴스가 쓴다. `NEXT_PUBLIC_` 에 넣지 않는다. 이유: 브라우저 번들·요청에 키가 나가지 않게. 프록시가 있는 이유가 이것이고, 서버는 키를 가지고 있어 카카오를 직접 부른다.
- **카카오 인스턴스는 둘이다.** 브라우저는 `kakaoAxios`(프록시 경유, 기본값), 서버는 `getServerKakaoApi()`(`src/shared/axios/kakao-server-axios.ts`) 를 `bookQueries.search(filter, http)` 에 넘긴다. `kakaoAxios` 는 상대 경로라 브라우저 전용이다. 이유: 같은 api·repository·queries·쿼리 키를 양쪽이 그대로 쓴다.
- **서버 첫 페이지 실패는 던진다.** `app/page.tsx` 는 `infiniteQuery` 로 받고, 실패하면 그대로 던져 `app/error.tsx` 가 보여 준다(따로 폴백 분기를 두지 않는다). 찜 목록은 브라우저 저장소에만 있어 `BrowseWishlistClientOnly` 로 브라우저에서 처음 그린다. `useIsClient`·`useCanRender*` 같은 렌더 게이트로 흉내 내지 않는다(lint).
- **서버에서 자기 자신의 `/api` 를 HTTP 로 부르지 않는다.** 요청 헤더(`x-forwarded-*`)로 주소를 만들면 SSRF 가 된다(lint).
- axios 는 `shared/axios`·`shared/error` 밖에서 import 하지 않는다. 브라우저 인스턴스(`shared/axios/kakao-axios.ts`)는 `entities/*/api` 에서만, 서버 인스턴스(`kakao-server-axios`)는 app 에서만 import 한다(lint). `createAxios`·`Api` 타입은 다른 곳(`shared/axios/kakao-server-axios.ts`, repository·queries 의 `http` 인자)에서도 쓴다. `fetch` 는 `src/app/api/kakao/[...path]/route.ts` 에서만(lint).
- 인터셉터는 분류만 한다. 토스트는 없다. 실패는 `SectionErrorBoundary` 가 화면에 보이고, 로그는 `shared/log` 로 남긴다.
- 카카오 성공 바디는 그대로 통과하고, 에러 바디(`{ errorType, message }`)만 응답 인터셉터가 `AppError`(code = `errorType`, kind = 상태 코드)로 바꾼다. 봉투 어댑터는 없다. repository 는 요청과 응답을 **zod 로 검증**한다. 화면은 검증된 타입만 받는다.
- 쿼리 키 뿌리는 entity 의 `xKeys`(`bookKeys`)에만 둔다.
- `useQuery`·`useInfiniteQuery` 대신 `useSuspenseQuery`·`useSuspenseInfiniteQuery`(lint). 로딩은 `<Suspense>`, 실패는 `SectionErrorBoundary`. 검색 조건이 바뀌면 `useDeferredValue` 로 새 결과가 올 때까지 이전 결과를 유지한다(`BrowseSearchResults`).
- QueryClient 는 `getQueryClient()`(서버: 요청마다 React `cache`, 브라우저: 탭마다 하나). 기본값 staleTime 60초, 창 포커스 재요청 없음, 다시 보내 나아질 실패만 1회 재시도. `dehydrate` 는 기본값(성공한 쿼리만).
- URL 상태는 **nuqs** 로만. parser 는 feature `model/` 에 하나(`features/search-books/model/search-params.ts` 의 `bookSearchParsers`). 서버는 같은 parser 로 만든 `parseBookSearchParams`(nuqs `createLoader`), 서버·클라이언트 모두 `toBookSearchFilter` 로 검색 조건을 만든다. `window.history` 를 직접 만지지 않는다(lint).
- 브라우저 저장값(찜 목록, 검색 기록)은 `shared/lib/storage-store.ts` 의 `createStorageStore`(localStorage + zod 검증)로 만들고 `useStorageStore` 로 구독한다. 저장 정책(찜 토글, 검색 기록 최대 개수·중복 제거)은 entity·feature `model/` 의 순수 함수로 두고 단위 테스트한다(`toggleWishlist`, `addSearchHistory`).
- 환경 변수는 `src/shared/axios/kakao-server-axios.ts`(서버 전용) 한 곳에서만 읽는다(zod 검증, lint). `typeof window` 로 갈라지는 분기는 views·widgets·features·entities·shared 에서 금지 — 예외는 환경 경계 파일 2곳(`shared/log`, `query-client.ts`).
- **빈 전달 레이어를 만들지 않는다.** feature 훅은 정책이 있을 때만 만든다 — 예: `use-book-search.ts` 는 전체 검색과 상세 검색(제목·저자명·출판사)이 동시에 걸리지 않게 하고 history 정책(`push`)을 고정한다. 단순 조회는 container 에서 `useSuspenseInfiniteQuery(bookQueries.search(filter))` 를 바로 쓴다. 인자를 그대로 넘기기만 하는 훅·함수·파일은 만들지 않는다. 반대로 엔드포인트가 있으면 repository(호출 + zod 검증)와 queries(키·queryOptions)는 **항상** 둔다.
- **Pure UI**: 화면을 가르는 앱 상태(서버 데이터, URL 상태, 저장값)는 container(views, widgets·features 슬라이스 루트 `<Name>.tsx`)에서만 읽는다. `ui/` 컴포넌트(`BookRow`, `HeartButton`, `SearchBar`, `DetailSearchPopover`)는 props 만 받고, 자기 상태(열림·입력값)만 `useState`, 사용자 행동은 콜백 props·slot 으로 알린다. `ui/` 의 조회·mutation 훅과 entity queries·api·repository import 는 lint 가 막는다.

## 에러·로그

- 종류 판단은 `classifyError` 하나(axios 에러·ZodError·AppError 를 같은 kind 로). 메시지 문자열로 종류를 맞히지 않는다.
- 영역 실패는 `SectionErrorBoundary`(Next `catchError` 기반)가, 라우트 실패는 `app/error.tsx` 가 받는다.
- `console` 은 `shared/log` 에서만. 로그 필드엔 원시값만 — 에러 객체, 요청/응답 바디, 헤더(인증 키)를 넣지 않는다.

## 코드 스타일 (docs/conventions.md, 전부 lint)

- `.tsx` 하나에 컴포넌트 하나(보조 컴포넌트도 같은 폴더의 별도 파일). `.tsx` 는 컴포넌트만 export — 상수·훅·store 는 `.ts`.
- `ui/`·`views/`·슬라이스 루트 container 의 `.tsx` 는 PascalCase, 파일 이름 = export 하는 컴포넌트 이름. `.ts` 와 슬라이스 폴더는 kebab-case.
- named export 만(Next 특수 파일만 default). `any`·`@ts-ignore` 금지. `import type`. 처리하지 않은 promise 금지. union switch 는 빠짐없이.
- **이름**: 함수는 동사 + 대상 + 실패 동작(`getKakaoServerConfig`, `getServerKakaoApi`, `toggleWishlist`, `createStorageStore`). `load`·`handle`·`process`·`make` 같은 모호한 동사와 `Data`·`Info`·`Util` 접미사는 lint 가 막는다. 표: docs/conventions.md §5.
- 스타일은 Tailwind 4 + `src/styles/`(theme.css 의 토큰, component.css 의 `typo-*` 클래스). 변형은 cva, 클래스 합치기는 `shared/lib/cn.ts` 의 `cn`.
- 드롭다운·팝업·펼침처럼 키보드·포커스·바깥 클릭을 다뤄야 하는 UI 는 직접 짜지 않고 Radix 를 쓴다 — Select·Popover·Slot 은 `shared/ui`(`Select`, `Popover`, `Button`)에서 감싸 쓰고, 펼침(Collapsible)은 `BookRow` 가 직접 쓴다. 이유: 접근성 동작을 다시 구현하면 빠뜨리기 쉽다. 예외: 최근 검색어는 Radix 에 combobox 가 없어 WAI-ARIA combobox 패턴(`aria-activedescendant`, ↑↓·Enter·Esc)으로 `SearchBar` 에 직접 둔다.
- 접근성은 jsx-a11y recommended. import 순서는 simple-import-sort(`eslint --fix`).

## 정석대로 개발한다 (docs/rules.md)

1. **근본 원인을 고친다.** 증상이 난 곳에 조건문을 덧대지 않는다. 고치기 전에 같은 함수를 부르는 곳을 모두 찾고, 공통 지점에서 한 번 고친다.
2. **프레임워크 내부 동작에 기대지 않는다.** `next/dist/*`, `window.next`, `history.state` 조작, 비공개 필드 금지. 공개 API 로 안 되면 먼저 프레임워크 문서(`node_modules/next/dist/docs/`)를 읽는다.
3. **죽은 코드·중복을 남기지 않는다.** 안 쓰는 export·파일·의존성은 knip 이 실패시킨다. 같은 판단(검색 조건 정규화, 찜 여부)은 한 곳에서만 한다. `next/navigation` 의 `redirect`·`permanentRedirect` 는 레이어 폴더(app·views·…·shared) 어디서도 import 하지 않는다(lint) — 필요해지면 `src/proxy.ts` 한 곳에 둔다.
4. **우회가 정말 불가피하면** 이슈를 만들고, 우회 코드 바로 위에 이유와 링크를 적는다:
   ```ts
   // WORKAROUND(https://github.com/org/repo/issues/123): 라이브러리 X 의 타입 정의 오류. 1.2 릴리스 후 제거
   ```
   `eslint-disable`, `@ts-expect-error`, `as unknown as`, `suppressHydrationWarning` 은 이 표식이 없으면 `npm run lint` 가 실패한다. `@ts-ignore`, `any` 는 금지.
5. **땜질 신호는 lint 가 막는다**: `window.history`·`History.prototype`, Next 내부 식별자(`__NEXT*`, `__PRIVATE_NEXTJS*`), 공용 코드의 `typeof window`/`isServer`, `setTimeout(fn, 0)`·임의 지연·`queueMicrotask`, 빈 catch·`.catch(() => {})`, non-null `!`, `@ts-ignore`, 렌더 게이트 훅. lint 가 못 보는 것(증상 위치 수정, 판단 중복, 테스트를 현재 동작에 맞춤)은 Stop 훅의 리뷰 게이트가 막는다(docs/rules.md).
6. **lint·테스트를 통과시키려고 규칙을 끄거나 테스트를 약하게 만들지 않는다.** 규칙이 틀렸다고 생각하면 이유를 적어 사람에게 제안한다.

## 커밋

- `type(scope): 요약` (feat, fix, refactor, test, docs, chore). 본문에 **왜** 바꿨는지.
- `git add -A`/`git add .` 금지 — 내가 바꾼 파일만 명시해 올린다. 이유: 다른 작업의 변경·비밀 파일(`.env`)이 섞인다.
- 문서가 코드와 달라지면 같은 커밋에서 문서를 고친다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

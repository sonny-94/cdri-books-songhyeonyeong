# 아키텍처 — 레이어와 폴더 규칙

이 문서는 "어디에 무엇을 두고, 무엇이 무엇을 import 해도 되는가"의 정본이다.
규칙은 사람이 지키는 게 아니라 **도구가 막는다.** 문서는 이유를 설명하고, 도구가 무엇을 검사하는지 알려 준다.

## 1. 레이어

Feature-Sliced Design(FSD)을 가볍게 쓴다. 위 레이어는 아래 레이어를 쓸 수 있고, 반대는 안 된다.

```
src/
  app/        라우팅 (Next App Router)
  views/      화면 = 서버 컴포넌트
  widgets/    화면 영역 = 여러 feature·entity 조합
  features/   사용자 행동 하나
  entities/   도메인 데이터
  shared/     도메인을 모르는 공용 코드
  server/     서버 전용 (특수 레이어)
```

| from \ to | views  | widgets | features | entities | shared | server |
| --------- | :----: | :-----: | :------: | :------: | :----: | :----: |
| app       |   ✅   |   ❌    |    ❌    |    ❌    |   ✅   |   ✅   |
| views     | 자기만 |   ✅    |    ✅    |    ✅    |   ✅   |   ✅   |
| widgets   |   ❌   | 자기만  |    ✅    |    ✅    |   ✅   |   ❌   |
| features  |   ❌   |   ❌    |  자기만  |    ✅    |   ✅   |   ❌   |
| entities  |   ❌   |   ❌    |    ❌    |  자기만  |   ✅   |   ❌   |
| shared    |   ❌   |   ❌    |    ❌    |    ❌    |   ✅   |   ❌   |
| server    |   ❌   |   ❌    |    ❌    |    ❌    |   ✅   |   ✅   |

**왜 이렇게 나누나**

- 아래 레이어일수록 많이 쓰이고 적게 바뀐다. 의존 방향을 한쪽으로 묶으면 바꿀 때 영향 범위가 위로만 번진다.
- 같은 레이어의 슬라이스끼리 import 하지 않으면, 슬라이스 하나를 지우거나 옮겨도 형제가 깨지지 않는다.
  둘 다 필요한 것은 아래 레이어로 내리거나, 위 레이어에서 조합한다(예: `widgets/todo-board` 가 `filter-todos` 와 `toggle-todo` 를 조합).
- `app` 이 widgets/features 를 직접 쓰지 않는 이유: 라우트 파일이 화면 조립을 떠맡기 시작하면 page.tsx 가 비대해지고 서버/클라이언트 경계가 흐려진다. 화면은 view 에서 만든다.
- `server` 를 따로 둔 이유: 서버 전용 코드(환경 변수, 업스트림 호출)가 `shared` 에 섞이면 브라우저 번들에 딸려 들어가거나, 브라우저 코드가 실수로 서버 모듈을 import 한다. `server/` 의 모든 파일은 `import 'server-only'` 로 시작해 브라우저 번들에 들어가면 빌드가 실패한다.

## 2. 슬라이스 안 구조

| 레이어   | 허용 폴더                                   | 예                                              |
| -------- | ------------------------------------------- | ----------------------------------------------- |
| views    | (폴더 없음) `PascalCase.tsx` + `index.ts`   | `views/todos/TodosView.tsx`                     |
| widgets  | `ui/ hooks/ model/` + 루트 container `.tsx` | `widgets/todo-board/TodoBoard.tsx`              |
| features | `ui/ hooks/ model/` + 루트 container `.tsx` | `features/toggle-todo/hooks/use-toggle-todo.ts` |
| entities | `model/ api/ repository/ queries/ ui/`      | `entities/todo/repository/todo-repository.ts`   |

- 슬라이스 이름은 kebab-case. feature 는 동사-명사(`toggle-todo`, `filter-todos`).
- `ui/` 아래는 `PascalCase/PascalCase.tsx` 폴더 단위. 파일 하나에 컴포넌트 하나. **props 만 받는다**(§7).
- widgets·features 슬라이스 루트의 `PascalCase.tsx` 는 앱 상태를 읽는 container 다(§7).
- `hooks/` 파일은 `use-*.ts`.
- 모든 슬라이스는 `index.ts` 가 공개 API 다. 바깥에서 쓰는 것만 export 한다(쓰지 않는 export 는 knip 이 잡는다).
- 테스트는 대상 옆에 `*.test.ts` 로 둔다.

## 3. shared

| 폴더               | 내용                                                                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared/axios`     | `create-axios.ts`(axios.create 는 여기만), 도메인 인스턴스 `main-axios.ts`(공개)·`auth-axios.ts`(인증, 브라우저 전용), `envelopes.ts`(봉투 어댑터) |
| `shared/config`    | `public-env.ts`(NEXT_PUBLIC 값, zod)                                                                                                               |
| `shared/error`     | `AppError`, `classifyError`                                                                                                                        |
| `shared/log`       | 로거(이 앱의 유일한 console 사용처)                                                                                                                |
| `shared/query`     | `createQueryClient`(기본값, mutation 실패 처리)                                                                                                    |
| `shared/providers` | root layout 의 전역 provider                                                                                                                       |
| `shared/ui`        | 도메인 없는 UI. `ui/Name/Name.tsx` + `ui/Name/index.ts`                                                                                            |

shared 는 도메인 단어(todo, user…)를 모른다. 도메인이 들어가면 entities 로 옮긴다.

## 4. 강제 방법

| 검사                                                     | 도구                                                                                      | 위치                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------- |
| 레이어 방향, 같은 레이어 슬라이스 금지, barrel 강제      | `no-restricted-imports` (슬라이스 폴더를 읽어 자동 생성)                                  | `eslint.config.mjs`                       |
| 상대 경로로 슬라이스 밖 탈출                             | `local/no-relative-outside-boundary`                                                      | `eslint/local-plugin.mjs`                 |
| `'use client'` 파일의 서버 모듈 import                   | `local/no-server-import-in-client`                                                        | 〃                                        |
| `src/server` 의 `server-only` 누락                       | `local/require-server-only`                                                               | 〃                                        |
| views 의 `'use client'`, default export, `'use server'`  | `no-restricted-syntax`                                                                    | `eslint.config.mjs`                       |
| `ui/` 의 조회·mutation 훅, entity queries·api·repository | `no-restricted-syntax` (블록 `pure-ui`)                                                   | `eslint.config.mjs`                       |
| 폴더·파일 위치와 이름                                    | 스크립트                                                                                  | `scripts/check-structure.mjs`             |
| 컴포넌트·파일 이름·TS·import 정렬                        | eslint(react, react-refresh, check-file, jsx-a11y, simple-import-sort, typescript-eslint) | `eslint.config.mjs` — docs/conventions.md |
| 규칙이 실제로 막는지                                     | vitest                                                                                    | `tests/eslint-rules.test.ts`              |

**규칙이 조용히 풀리는 것 막기.** ESLint flat config 는 같은 규칙을 뒤 블록이 덮어쓴다. 블록을 하나 추가해 `no-restricted-imports` 를 걸면 앞 블록의 레이어 금지가 사라진다.
그래서 `eslint.config.mjs` 는 파일 묶음마다 "그 파일에 걸릴 전체 목록"을 함수로 계산해 넣고, `tests/eslint-rules.test.ts` 가 금지해야 할 코드를 실제로 lint 해서 확인한다.
규칙을 바꾸면 이 테스트에 케이스를 추가한다.

## 5. 새 코드를 어디에 둘까

1. 서버에서만 돌아야 하나(비밀, 업스트림 주소) → `server/`
2. 도메인 데이터의 모양·조회·저장인가 → `entities/<domain>`
3. 사용자가 하는 행동 하나인가(버튼, 폼, 필터) → `features/<verb-noun>`
4. 여러 행동·데이터를 한 영역에 모으나 → `widgets/<name>`
5. 화면 하나의 데이터 준비 + 배치인가 → `views/<screen>`
6. 도메인을 모르는 도구인가 → `shared/`

애매하면 아래 레이어에 두고, 두 번째 사용처가 생길 때 옮긴다. 미리 일반화하지 않는다.

**작고 읽기 전용인 화면은 page.tsx 에서 바로 그려도 된다**(데이터를 기다리지 않거나, 기다려도 Suspense 없이 page 최상단에서 await 하는 경우).

- page.tsx 는 entity barrel(queries)과 `@/server/query` 를 import 할 수 있다(lint 예외 `exceptions/page-reads-entities`). widgets·features 는 여전히 금지, 인증 도메인 entity 도 금지.
- 화면이 커지거나 클라이언트 상호작용이 생기면 `views/<screen>` 으로 분리한다(상호작용 컴포넌트는 widgets·features).
- 메타데이터와 본문이 **같은 조회**를 쓸 때만 그 조회를 함수 하나로 묶는다. 둘 다 쓰므로 그 함수는 view 슬라이스의 `.ts` 에 둔다(`.tsx` 는 컴포넌트만 export): `views/todo-detail/get-todo-or-not-found.ts`. 하나만 쓰면 묶지 않고 바로 호출한다(빈 전달 레이어 금지, §6).

## 6. 빈 전달 레이어 금지

레이어는 **할 일이 있을 때만** 거친다. 인자를 그대로 넘기기만 하는 훅·함수·파일은 읽는 사람에게 한 단계를 더 따라가게 할 뿐 아무것도 지키지 않는다.

| 층                                | 언제 만드나                                                                            | 예                                                                                                                                                       |
| --------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository + queries              | 엔드포인트가 있으면 **항상**. 호출 + zod 검증, 쿼리 키 관리 지점이라 생략하지 않는다   | `entities/todo/repository`, `entities/todo/queries`                                                                                                      |
| feature 훅(유즈케이스 훅)         | 흐름 로직이 있을 때만: 낙관적 업데이트·롤백, 중복 실행 방지, 여러 쿼리 조합, 정책 판단 | `features/toggle-todo/hooks/use-toggle-todo.ts`(낙관적 업데이트·롤백), `features/filter-todos/hooks/use-todo-filter.ts`(공유 parser + history 정책 고정) |
| (만들지 않음) 단순 조회를 감싼 훅 | content 에서 `useSuspenseQuery(xQueries.y(repository, …))` 를 바로 쓴다                | `widgets/todo-summary`                                                                                                                                   |

```ts
// ✗ 만들지 않는다 — 인자를 그대로 넘길 뿐이다
export const useTodoList = (filter: TodoListFilter) => useSuspenseQuery(todoQueries.list(filter))

// ✓ content 에서 바로
const { data } = useSuspenseQuery(todoQueries.list(filter))
```

나중에 흐름 로직이 생기면 그때 훅으로 꺼낸다. 안 쓰는 export·파일은 knip 이 CI(`pnpm verify`)에서 실패시키고, 전달만 하는 층은 리뷰어 에이전트 체크리스트가 본다(lint 로는 판별하기 어렵다).

## 7. Pure UI — 앱 상태는 container 에서, `ui/` 는 props 만

화면을 갈라지게 하는 앱 상태(서버 데이터, URL 상태, 역할·요금제·플래그)는 **섹션 진입 컴포넌트(container)** 에서만 읽는다. 그 아래 `ui/` 컴포넌트는 props 만 받는다.

| 자리                                                           | 하는 일                                                                                                                                 | 예                                                                                |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| container — views, widgets·features 슬라이스 루트 `<Name>.tsx` | `useSuspenseQuery`·mutation 훅·URL 상태 훅을 쓰고, 결과를 props 로 내려 준다                                                            | `widgets/todo-board/TodoBoard.tsx`, `features/toggle-todo/ToggleTodoCheckbox.tsx` |
| `ui/<Name>/<Name>.tsx`                                         | props 로 그린다. UI 자신의 상태(드롭다운 열림, 입력 중인 값)는 `useState` 로. 사용자 행동은 콜백 props(`onSelect`, `onChange`)로 알린다 | `entities/todo/ui/TodoItem`(`action` slot), `shared/ui/*`                         |

**이유.** 상태를 읽는 곳이 섹션마다 한 군데면, 화면 분기를 찾을 때 container 만 보면 된다. `ui/` 는 props 조합만으로 모든 상태를 그릴 수 있어 테스트·미리보기가 쉽다.

**lint**(`eslint.config.mjs` 블록 `pure-ui`): `src/{widgets,features,entities,shared}/**/ui/**` 에서 `useSuspenseQuery`·`useQuery`·`useMutation`(+ `Queries`·`InfiniteQuery` 변형)과 `*Queries`·`*Keys`·`*Api`·`*Repository` import, `queries/`·`api/`·`repository/` 경로 import 를 막는다. 테스트: `tests/eslint-rules.test.ts` 의 `[Pure UI]`.

**표시 조건 계산이 생기면 view model 로.** 상태 여러 개를 조합해 무엇을 보일지 정하는 계산(예: 역할 × 요금제 × 남은 횟수 → 버튼 문구·비활성 여부)이 container 에 쌓이면, 순수 함수 `to<Name>ViewModel(state)` 로 꺼내 같은 슬라이스 `model/` 에 두고 단위 테스트한다. container 는 상태를 읽어 이 함수에 넘기고, 결과를 `ui/` 에 props 로 준다. 조건이 한두 개면 만들지 않는다(§6 빈 전달 레이어 금지). todos 예제는 조건이 "목록이 비었나" 정도라 view model 이 없다.

**후속(지금은 도입하지 않음)**: `ui/` 가 props 만 받으므로 Storybook 으로 상태 조합 grid(빈 목록·로딩·에러·권한별)를 만들 수 있다. 표시 조건이 많은 화면이 생기면 도입을 검토한다.

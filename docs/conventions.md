# 코드 스타일·컴포넌트 규칙

모두 `pnpm lint`(eslint + scripts)가 막는다. 규칙마다 실제로 막히는지 `tests/eslint-rules.test.ts` 가 위반 예시로 확인한다.
lint 는 세 곳에서 강제된다: 파일을 고칠 때(Claude 훅 `.claude/hooks/lint-edited.mjs`), 커밋할 때(lefthook pre-commit: staged 파일 eslint --fix), push·CI(`pnpm verify`).

## 1. 컴포넌트

| 규칙                                                                                                                | 도구                                   | 이유                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `.tsx` 파일 하나에 컴포넌트 하나                                                                                    | `react/no-multi-comp`                  | 파일 이름으로 컴포넌트를 찾을 수 있다. 커지면 나누기 쉽다                                                              |
| 보조 컴포넌트도 **같은 폴더의 별도 파일**로                                                                         | (위 규칙, 팀 기준)                     | "작은 건 같이 둬도 된다"를 허용하면 경계가 계속 밀린다. 예외 없이 나눈다                                               |
| `.tsx` 는 컴포넌트만 export. 상수·훅·함수·store 는 `.ts` 로                                                         | `react-refresh/only-export-components` | 컴포넌트가 아닌 export 가 섞이면 Fast Refresh 가 상태를 버린다. 예: `shared/ui/Toaster/Toaster.tsx` + `toast-store.ts` |
| Next 라우트 파일은 `metadata`·`generateMetadata`·`viewport`·`dynamic` 등만 함께 export 가능                         | 같은 규칙의 `allowExportNames`         | Next 가 정한 export                                                                                                    |
| `catchError`(next/error)로 감싼 컴포넌트 export 허용                                                                | 같은 규칙의 `extraHOCs`                | 컴포넌트를 돌려주는 HOC                                                                                                |
| `ui/`·`views/`·슬라이스 루트 container 의 `.tsx` 는 파일 이름과 같은 이름의 컴포넌트를 export                       | `local/component-matches-file-name`    | `ui/TodoItem/TodoItem.tsx` → `TodoItem`                                                                                |
| named export 만. Next 특수 파일(page, layout, template, error, global-error, not-found, loading, default)만 default | `no-restricted-syntax`                 | 검색·리팩터링이 쉽다                                                                                                   |
| 접근성                                                                                                              | `jsx-a11y` recommended                 | alt, 키보드로 쓸 수 없는 클릭 요소, label 등                                                                           |

## 2. 파일·폴더 이름

| 대상                                                      | 규칙                                                                              | 도구                                    |
| --------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------- |
| `.ts` 파일                                                | kebab-case (`todo-repository.ts`, `use-toggle-todo.ts`, `classify-error.test.ts`) | `check-file/filename-naming-convention` |
| `ui/`·`views/` 의 `.tsx`, widgets·features 루트 container | PascalCase (`TodoItem.tsx`, `TodosView.tsx`, `TodoBoard.tsx`)                     | 〃                                      |
| `app/` 의 `.tsx`                                          | kebab-case (Next 특수 파일 이름)                                                  | 〃                                      |
| 슬라이스 폴더                                             | kebab-case (`toggle-todo`)                                                        | `check-file/folder-naming-convention`   |
| `app/` 폴더                                               | Next 라우터 규칙(`[id]`, `(group)`, `[...path]`)                                  | 〃                                      |
| `ui/` 아래 컴포넌트 폴더                                  | `PascalCase/PascalCase.tsx`                                                       | `scripts/check-structure.mjs`           |
| hooks                                                     | `hooks/use-*.ts`                                                                  | `scripts/check-structure.mjs`           |

## 3. TypeScript

| 규칙                                                                                         | 이유                                                                 |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `no-explicit-any`, `@ts-ignore` 금지, `@ts-expect-error` 는 설명 필수                        | 타입 구멍을 숨기지 않는다                                            |
| `consistent-type-imports`                                                                    | 타입만 쓰는 import 는 `import type` — 번들에 섞이지 않게             |
| `no-floating-promises`, `no-misused-promises` (recommendedTypeChecked)                       | 처리하지 않은 promise, `if (asyncFn())`·`forEach(async …)` 같은 실수 |
| `switch-exhaustiveness-check` (default 로 뭉개기 불가)                                       | union 에 값이 추가되면 처리 안 한 switch 가 컴파일 단계에서 드러난다 |
| `eqeqeq`                                                                                     | `==` 의 형 변환 버그                                                 |
| tsconfig: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `verbatimModuleSyntax` |                                                                      |

## 4. 그 밖

| 규칙                                                                                                        | 도구                                                 |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `console` 금지(`shared/log` 만)                                                                             | `no-console`                                         |
| eslint 끄기: 전체 끄기 금지, 사유(`-- 이유`) 필수, 쓸모없어진 disable 은 에러 + `WORKAROUND(이슈 URL)` 표식 | `eslint-comments/*`, `scripts/check-workarounds.mjs` |
| import 정렬 — 이 규칙 하나만(prettier 에 정렬 플러그인 없음). `eslint --fix` 가 고친다                      | `simple-import-sort/imports`, `/exports`             |
| 포맷                                                                                                        | prettier (`.prettierrc`)                             |
| 파일 길이 300줄 경고                                                                                        | `max-lines`                                          |

## 5. 이름

이름만 보고 **무엇을 하는지, 실패하면 어떻게 되는지** 알 수 있어야 한다. 본문을 열어야 아는 이름은 고친다.
lint 가 막는 것은 아래 표의 금지 항목이고(`no-restricted-syntax`, `tests/eslint-rules.test.ts` "[명명]"), 나머지는 리뷰어가 본다.

### 함수: 동사 + 대상 (+ 실패 동작)

| 동사                            | 뜻                                                                             | 예                                                  |
| ------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------- |
| `get`                           | 값을 돌려준다(캐시·이미 있는 값 포함). 없으면 아래 접미사로 실패 동작을 적는다 | `getQueryClient`, `getServerEnv`, `getAuthHeaders`  |
| `fetch`                         | 네트워크로 받아 온다(기다림)                                                   | `fetchOnServer`                                     |
| `prefetch`                      | 나중에 쓸 데이터를 미리 받기 시작한다(기다리지 않음)                           | `prefetch`                                          |
| `parse` / `validate`            | 모르는 입력을 검증해 타입으로 바꾼다 / 검증만 한다                             | `parseTodoFilter`, `schema.parse`                   |
| `create`                        | 새 객체를 만든다(`make`·`build` 대신 하나로)                                   | `createAxios`, `createQueryClient`, `createLogger`  |
| `to` / `from`                   | 변환한다                                                                       | `toErrorFields`, `kindFromStatus`                   |
| `with`                          | 한 값만 바꾼 복사본을 돌려준다(원본 불변)                                      | `withTodoDone`                                      |
| `is` / `has` / `can` / `should` | boolean                                                                        | `isAppError`, `isProxiedUpstream`                   |
| `use`                           | React 훅. 뒤에 행동이나 대상                                                   | `useToggleTodo`, `useTodoFilter`                    |
| 행동 동사                       | 상태를 바꾼다                                                                  | `setTodoDone`, `refreshTokens`, `forwardToUpstream` |

- **실패 동작은 이름에 적는다**: 없으면 404 → `…OrNotFound`, 던진다 → `…OrThrow`, null → `…OrNull`. 예: `getTodoOrNotFound`(없으면 `notFound()`). 기본(접미사 없음)은 "실패하면 에러를 던진다".
- **금지 동사(lint)**: `load`, `handle`, `process`, `manage`, `do`, `perform`, `execute`, `run`, `make`. 실제로 하는 일(가져오기? 파싱? 전달?)로 바꾼다. 예: `loadTodoFilter` → `parseTodoFilter`, 프록시 route 의 `handle` → `forwardToProxy`.
- 함수 이름에 명사만 쓰지 않는다: `serverEnv()` → `getServerEnv()`, `dehydratedState()` → `dehydrateServerQueries()`.
- 같은 일에는 같은 동사를 쓴다. 저장소 안에서 `create` 와 `make` 를 섞지 않는다.

### 값·타입

- 무엇인지 말하는 명사: `todo`, `filterParams`, `errorFields`. **금지 접미사(lint)**: `Data`, `Info`, `Helper(s)`, `Util(s)`, `Manager`, `Stuff`, `Temp`, `Tmp`.
- 지역 이름이 프레임워크 API 와 겹치지 않게 한다: 프록시의 404 응답은 `notFound` 가 아니라 `notFoundResponse`(Next 의 `notFound()` 와 헷갈린다).
- 축약하지 않는다(`res`, `cfg`, `btn`, `msg`). 업계 표준(`id`, `url`, `api`, `env`)만 허용.
- 상수는 `UPPER_SNAKE_CASE`, zod 스키마는 `xSchema`, 쿼리 키 팩토리는 `xKeys`, queryOptions 팩토리는 `xQueries`, api 는 `xApi`, repository 는 `xRepository`.

### 컴포넌트·파일

- 컴포넌트는 화면에서의 역할을 말하는 명사(PascalCase): `TodoBoard`, `ToggleTodoCheckbox`, `MePanelClientOnly`. 파일 이름 = 컴포넌트 이름(lint).
- `.ts` 파일 이름은 주된 export 의 kebab-case: `todo-repository.ts` → `todoRepository`, `use-toggle-todo.ts` → `useToggleTodo`.

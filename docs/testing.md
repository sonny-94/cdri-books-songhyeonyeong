# 검증과 테스트

## 1. 명령

| 명령             | 하는 일                                           | 언제                       |
| ---------------- | ------------------------------------------------- | -------------------------- |
| `pnpm typecheck` | `next typegen`(라우트 타입 생성) → `tsc --noEmit` | 항상                       |
| `pnpm lint`      | eslint → `check-structure` → `check-workarounds`  | 항상                       |
| `pnpm test`      | vitest (단위 + lint 규칙 테스트)                  | 항상                       |
| `pnpm knip`      | 안 쓰는 파일·export·의존성                        | 항상                       |
| `pnpm verify`    | 위 넷을 순서대로. **완료 기준**                   | 커밋 전                    |
| `pnpm e2e`       | Playwright(운영 빌드 + mock-api)                  | UI·데이터 흐름을 바꿨을 때 |
| `pnpm build`     | 운영 빌드                                         | 배포 설정을 바꿨을 때      |

판단은 **exit code** 로 한다. `| tail` 로 출력을 자르면 실패가 가려지니 쓰지 않는다.

## 2. 무엇을 어떻게 테스트하나

| 대상                        | 방식                                                                            | 예                                       |
| --------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------- |
| 순수 로직(변환, 분류, 파서) | vitest, 대상 옆 `*.test.ts`                                                     | `classify-error.test.ts`, `todo.test.ts` |
| api 클라이언트              | axios 어댑터를 바꿔 끼워 봉투·업무 코드·HTTP 오류, 봉투가 다른 두 번째 업스트림 | `create-axios.test.ts`                   |
| 아키텍처 규칙               | 금지 코드를 실제로 lint 해서 기대 규칙이 걸리는지                               | `tests/eslint-rules.test.ts`             |
| 검사 스크립트               | 통과/실패 입력                                                                  | `tests/check-workarounds.test.ts`        |
| 화면 흐름                   | Playwright, 사용자 관점(role·label 로 찾기)                                     | `e2e/todos.spec.ts`                      |

- **테스트 이름은 무엇이 깨졌는지 말한다.** "works" 가 아니라 "한 항목의 롤백이 동시에 바뀐 다른 항목을 되돌리지 않는다".
- 픽스처는 실제 계약을 따른다. 틀린 가정을 픽스처로 굳히지 않는다.
- 컴포넌트 단위 테스트는 기본으로 두지 않는다. 화면은 e2e 로, 로직은 순수 함수로 꺼내 단위 테스트한다.

## 3. e2e 규칙

- 모든 테스트는 **콘솔 에러가 없어야** 통과한다(`watchConsole`). hydration 불일치가 콘솔 에러로 나오기 때문이다.
  실패가 예상되는 테스트만 `allow` 로 그 메시지를 허용한다.
- 운영 빌드(`next build && next start`)로 돈다. 스트리밍·hydrate 시점이 실제와 같고, hydration 오류는 운영에서도 콘솔 에러(React #418 등)로 나온다. dev 서버는 첫 컴파일이 느려 hydrate 전에 클릭이 들어가는 등 실제와 다른 경쟁이 생겼다.
- `e2e/streaming.spec.ts` 는 mock-api 의 `/__config`(지연)·`/__stats`(요청 수)로 스트리밍을 검증하고 측정값을 `[measure]` 로 출력한다(docs/performance.md).
- mock-api 는 상태를 가진다. 테스트는 순서대로(`workers: 1`) 돌고, 바꾼 상태는 테스트 끝에 되돌린다.
- 실제 백엔드로 돌리려면 `E2E_API_BASE_URL=http://localhost:8080 pnpm e2e`.
- 처음 한 번 브라우저 설치: `pnpm exec playwright install chromium-headless-shell`.

## 4. 새 lint 규칙을 추가할 때

1. `tests/eslint-rules.test.ts` 의 `MUST_FAIL` 에 막아야 할 코드를 먼저 넣고 실패하는지 본다.
2. `eslint.config.mjs` 에 규칙을 넣는다. 같은 규칙 이름을 새 블록에서 다시 설정하지 말고 `restrictedImports()`/`restrictedSyntax()` 함수에 추가한다.
3. 허용해야 할 코드도 케이스로 넣는다.
4. `docs/rules.md` 에 이유를 쓴다.

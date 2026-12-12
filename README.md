# CERTICOS BOOKS

Next.js 16(App Router) + TanStack Query 5 + zod 4 + nuqs + Tailwind 4 스타터.
"땜질 코드"(증상 덮기, 프레임워크 내부 의존, 죽은 코드)가 들어오지 못하게 **규칙을 도구로 강제**하는 것이 목적이다.

## 시작

```bash
pnpm install
cp .env.example .env.local   # 실제 백엔드가 있으면 NEXT_PUBLIC_MAIN_API_BASE_URL·AUTH_API_BASE_URL 수정, 없으면 이 줄 생략(mock-api 사용)
pnpm dev                     # http://localhost:3000/todos
```

## 매일 쓰는 명령

```bash
pnpm verify   # typecheck → lint → test → knip (커밋 전, 완료 기준)
pnpm e2e      # 브라우저 시나리오 (처음 한 번: pnpm exec playwright install chromium-headless-shell)
```

## 들어 있는 것

| 영역          | 내용                                                                                                                                                                 | 문서                       |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| 구조          | FSD 레이어(app/views/widgets/features/entities/shared + server), eslint 로 import 방향 강제                                                                          | docs/architecture.md       |
| 데이터        | axios 도메인 인스턴스 → api → repository(zod) → queries → UI, 공개 API(서버·브라우저 직접)/인증 API(브라우저 전용, 프록시), 요청 단위 낙관적 업데이트, nuqs URL 상태 | docs/data-flow.md          |
| 에러·로그     | classifyError(axios·zod·AppError → kind, be 업무 코드 매핑), 영역별 에러 경계, mutation 실패 한 곳 처리, 로거 하나                                                   | docs/errors-and-logging.md |
| 정석 규칙     | 우회 금지 패턴, `WORKAROUND(이슈 URL)` 표식, knip                                                                                                                    | docs/rules.md              |
| 성능 측정     | 스트리밍 SSR: 껍데기 즉시, 섹션 도착 순서, hydrate 후 재요청 0                                                                                                       | docs/performance.md        |
| 검증          | vitest(단위 + lint 규칙 테스트), Playwright(콘솔 에러 0)                                                                                                             | docs/testing.md            |
| 도구          | pnpm 공급망 정책, lefthook, Claude Code 훅·스킬·리뷰어                                                                                                               | docs/tooling.md            |
| AI 규칙       | `AGENTS.md`(공통), `CLAUDE.md`(Claude Code 전용), `.claude/`                                                                                                         |                            |
| 프로젝트 지식 | 제품·결정·기능 문서                                                                                                                                                  | context/                   |

## 예제 기능 (todos) 지우기

예제는 견본이다. 첫 기능을 만든 뒤 지운다:
`src/entities/todo`, `src/features/{toggle-todo,filter-todos}`, `src/widgets/todo-board`, `src/views/todos`, `src/app/todos`,
`e2e/todos.spec.ts`, `src/server/upstream.ts` 의 todos 경로, `scripts/mock-api.mjs` 의 todos.
`tests/eslint-rules.test.ts` 는 예제 슬라이스 이름을 경로로 쓰므로 새 슬라이스 이름으로 바꾼다.

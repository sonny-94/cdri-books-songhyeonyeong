@AGENTS.md

## Claude Code 전용

규칙 본문은 위 `AGENTS.md` 다(다른 에이전트와 같이 쓰려고 한 파일에 둔다). 여기에는 Claude Code 에만 있는 장치를 적는다.

- **훅** (`.claude/settings.json`)
  - 파일을 고칠 때마다 `.claude/hooks/lint-edited.mjs` 가 그 파일에 eslint·구조 검사·우회 표식 검사를 돌린다. 실패하면 편집이 막힌 것으로 보고 메시지대로 고친다.
  - 턴을 끝낼 때 `.claude/hooks/verify-on-stop.mjs` 가 typecheck 와 바뀐 파일 관련 테스트를 돌린다. 실패하면 한 번 더 일할 기회가 주어진다. 다른 세션이 만든 실패라면 고치지 말고 보고한다.
  - 턴을 끝낼 때 `.claude/hooks/review-gate.mjs` 가 이번 diff 를 `reviewer` 기준으로 검토한다. FAIL 이면 지적된 곳을 근본 원인에서 고친다. 지적이 틀렸다고 판단하면 고치지 말고 이유를 보고한다(같은 diff 는 다시 막지 않는다).
- **권한**: lint 설정·검사 스크립트·`.claude/` 를 고치려면 사용자 확인을 받는다. 규칙을 바꾸는 일은 사람이 결정한다.
- **경로별 규칙**: `.claude/rules/*.md` 는 해당 경로 파일을 열 때 자동으로 붙는다.
- **스킬**: 새 백엔드 API(업스트림)는 `new-upstream`, 새 도메인은 `new-entity`, 새 사용자 행동은 `new-feature`, 새 화면은 `new-screen`.
- **새 페이지 추가**: `new-screen` 스킬. 패턴은 하나(스트리밍 SSR) — view 에서 prefetch 를 **시작만** → HydrationBoundary → 섹션마다 에러 경계 + Suspense → content 는 useSuspenseQuery 로 이어받아 읽기만(docs/data-flow.md §5). 서버 요청 실패는 그 섹션의 경계가 받는다.
- **Pure UI**: 앱 상태는 container(슬라이스 루트 `<Name>.tsx`)에서 읽고 `ui/` 에는 props 로 준다(lint). 표시 조건 계산이 쌓이면 `to<Name>ViewModel` + 단위 테스트. Storybook 은 후속 항목(docs/architecture.md §7).
- **빈 전달 레이어 금지**: feature 훅은 흐름 로직(낙관적 업데이트·롤백, 중복 실행 방지, 쿼리 조합, 정책)이 있을 때만. 단순 조회는 content 에서 entity queries 를 바로. repository·queries 는 엔드포인트마다 항상(AGENTS.md).
- **서버 prefetch 를 await 할지**: 기본은 await 안 함(스트리밍). `await fetchOnServer` 는 데이터로 notFound/redirect 를 정할 때, generateMetadata 에 데이터가 필요할 때, SEO 공개 페이지의 검색 노출 본문일 때만(부가 영역은 여전히 스트리밍). 표: docs/data-flow.md §5 "await 할지 기준".
- **API 도메인 두 종류**: 공개 API(인스턴스 하나·절대 주소, 서버 prefetch 와 브라우저가 직접) / 인증 API(브라우저 전용 `/api/proxy/<name>`, 프록시가 토큰, 서버 prefetch 금지 — lint). 레이어는 `entities/x/api`(인스턴스 import) → `repository`(zod 요청·응답) → `queries`. 새 도메인 인스턴스는 `new-upstream` 스킬(docs/data-flow.md §3).
- **이름**: 새 이름을 지을 때 docs/conventions.md §5 표를 따른다(동사 + 대상 + 실패 동작, 금지 동사·접미사는 lint). 이름만 보고 하는 일과 실패 동작을 알 수 없으면 고친다.
- **코드 스타일**: lint 가 막으면 규칙을 끄지 말고 고친다 — 컴포넌트가 둘이면 파일을 나누고, `.tsx` 에서 상수·훅을 export 하면 `.ts` 로 옮기고, import 순서는 `pnpm exec eslint --fix <파일>`. 목록은 docs/conventions.md.
- **리뷰**: 기능을 끝내면 `reviewer` 에이전트로 diff 를 검토한다(lint 가 못 보는 것: 근본 원인인가, 중복 판단이 생겼나).

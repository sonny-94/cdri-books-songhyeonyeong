@AGENTS.md

## Claude Code 전용

규칙 본문은 위 `AGENTS.md` 다(다른 에이전트와 같이 쓰려고 한 파일에 둔다). 여기에는 Claude Code 에만 있는 장치를 적는다.

- **훅** (`.claude/settings.json`)
  - `src/`·`scripts/`·`eslint/`·`tests/`·`e2e/` 의 `.ts`·`.tsx`·`.mjs` 를 고칠 때마다 `.claude/hooks/lint-edited.mjs` 가 그 파일에 eslint·구조 검사·우회 표식 검사를 돌린다. 실패하면 편집이 막힌 것으로 보고 메시지대로 고친다.
  - 턴을 끝낼 때 `.claude/hooks/verify-on-stop.mjs` 가 (git 기준 바뀐 `.ts`·`.tsx` 가 있으면) typecheck 와 `vitest related` 를 돌린다. 실패하면 한 번 더 일할 기회가 주어진다. 다른 세션이 만든 실패라면 고치지 말고 보고한다.
  - 턴을 끝낼 때 `.claude/hooks/review-gate.mjs` 가 이번 diff 를 `reviewer` 기준으로 검토한다. FAIL 이면 지적된 곳을 근본 원인에서 고친다. `claude` CLI 가 없으면 경고만 남기고, `REVIEW_GATE=off` 로 끌 수 있다. 지적이 틀렸다고 판단하면 고치지 말고 이유를 보고한다(같은 diff 는 다시 막지 않는다).
- **권한**: lint 설정(`eslint.config.mjs`, `eslint/`, `tests/eslint-rules.test.ts`)·검사 스크립트·`knip.json`·`tsconfig.json`·`lefthook.yml`·`.claude/` 를 고치려면 사용자 확인을 받는다. 규칙을 바꾸는 일은 사람이 결정한다. `git add -A`·`--no-verify`·`.env` 읽기는 막혀 있다.
- **git 훅**: CI 는 없다. 커밋·push 때 lefthook(`lefthook.yml`)이 돈다 — pre-commit 은 스테이징 파일에 prettier·eslint `--fix`·우회 표식 검사, pre-push 는 `pnpm verify`.
- **경로별 규칙**: `.claude/rules/*.md` 는 해당 경로 파일을 열 때 자동으로 붙는다.
- **스킬**: 새 도메인(카카오 엔드포인트)은 `new-entity`, 새 사용자 행동은 `new-feature`, 새 화면은 `new-screen`.
- **새 페이지 추가**: `new-screen` 스킬. `app/<route>/page.tsx` 가 서버 쪽 조립을 맡는다 — 카카오 데이터가 필요하면 URL(`searchParams`)을 읽어 첫 페이지를 서버 인스턴스로 `fetchInfiniteQuery` 하고(실패하면 던져 `app/error.tsx` 가 받는다) `<HydrationBoundary>` 안에 view 하나를 그린다 → view(`'use client'`)는 제목을 그리고(헤더는 `app/layout.tsx`) 영역마다 `SectionErrorBoundary` 를 두고 features 를 조립한다. feature 끼리는 import 하지 않으므로 찜 버튼 같은 다른 feature 는 view 가 slot(`renderAction`)·콜백 props 로 끼운다 → localStorage 영역은 `*ClientOnly.tsx`(`next/dynamic` `ssr:false`, `BrowseWishlistClientOnly`)로 브라우저에서 처음 그린다 → container 는 `useSuspenseInfiniteQuery`·`useStorageStore` 로 읽는다.
- **카카오 인스턴스는 둘**: 브라우저는 `kakaoAxios` → `/api/kakao` → 프록시(`src/app/api/kakao/[...path]/route.ts`)가 `Authorization: KakaoAK <키>` 를 붙인다(키는 서버 env 에만, 브라우저가 키를 보지 않게). 서버는 `getServerKakaoApi()`(`src/shared/axios/kakao-server-axios.ts`)로 카카오를 직접 부르고 `bookQueries.search(filter, http)` 에 넘긴다 — 쿼리 키가 같아 브라우저가 이어받는다. 레이어는 `entities/book/api`(인스턴스 인자, 기본값 `kakaoAxios`) → `repository`(zod 요청·응답) → `queries`. 카카오 경로를 추가하면 `app/api/kakao/[...path]/route.ts` 의 `ALLOWED_PATHS` 도 함께(`new-entity` 스킬, docs/data-flow.md).
- **Pure UI**: 앱 상태는 container(슬라이스 루트 `<Name>.tsx`)에서 읽고 `ui/` 에는 props 로 준다(lint). 예: `WishlistToggle`(container) → `HeartButton`(ui), `SearchResultList` → `BookRow`(ui, 찜 버튼은 view 가 넣는 slot). 표시 조건 계산이 쌓이면 `to<Name>ViewModel` + 단위 테스트. Storybook 은 후속 항목(docs/architecture.md §7).
- **빈 전달 레이어 금지**: feature 훅은 정책이 있을 때만 — 예: `use-book-search.ts`(전체 검색·상세 검색 상호 배타, history `push` 고정), `use-search-history.ts`(저장 정책은 model 순수 함수). 단순 조회는 container 에서 `bookQueries` 를 바로. repository·queries 는 엔드포인트마다 항상(AGENTS.md).
- **이름**: 새 이름을 지을 때 docs/conventions.md §5 표를 따른다(동사 + 대상 + 실패 동작, 금지 동사·접미사는 lint). 이름만 보고 하는 일과 실패 동작을 알 수 없으면 고친다.
- **코드 스타일**: lint 가 막으면 규칙을 끄지 말고 고친다 — 컴포넌트가 둘이면 파일을 나누고, `.tsx` 에서 상수·훅을 export 하면 `.ts` 로 옮기고, import 순서는 `pnpm exec eslint --fix <파일>`. 목록은 docs/conventions.md.
- **리뷰**: 기능을 끝내면 `reviewer` 에이전트로 diff 를 검토한다(lint 가 못 보는 것: 근본 원인인가, 중복 판단이 생겼나).

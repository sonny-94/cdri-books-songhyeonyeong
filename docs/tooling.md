# 도구 — 의존성, 훅

## 1. 런타임

- Node 22 (`.nvmrc`, `engines.node >=22`), pnpm 10 (`packageManager`).
- TypeScript 5.9. typescript-eslint 가 지원하는 범위(< 6.1)로 묶어 둔다. TS 7 로 올리려면 typescript-eslint 지원부터 확인한다.

## 2. 의존성 설치 정책 (`pnpm-workspace.yaml`)

| 설정                        | 의미                                        | 이유                                                                                  |
| --------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------- |
| `autoInstallPeers: false`   | peer 의존성을 자동 설치하지 않음(직접 명시) | lockfile 에 기록되는 값이라 PC 전역 설정에 맡기면 다른 PC 의 frozen install 이 깨진다 |
| `minimumReleaseAge: 10080`  | 공개 7일이 안 된 버전은 설치하지 않음       | 탈취된 계정으로 올린 악성 버전은 보통 며칠 안에 신고돼 내려간다                       |
| `blockExoticSubdeps: true`  | git·tarball URL 하위 의존성 차단            | 레지스트리 밖 코드가 몰래 들어오는 길                                                 |
| `trustPolicy: no-downgrade` | 이전 버전보다 출처 증명이 약해진 버전 차단  | 계정 탈취 정황                                                                        |
| `trustPolicyExclude`        | 위 정책 예외                                | 배포 방식만 바뀐 것을 확인한 패키지. **날짜와 확인 근거를 주석으로**                  |

- `eslint-config-next` 는 쓰지 않는다. 하위 의존성 하나가 `no-downgrade` 에 걸려서, 같은 내용을 플러그인(`@next/eslint-plugin-next`, `typescript-eslint`, `eslint-plugin-react-hooks`)으로 직접 구성했다.
- 새 의존성을 넣기 전에: 표준 API·이미 있는 의존성으로 안 되는지 먼저 본다. 넣으면 `context/decisions.md` 에 이유를 남긴다.

## 3. Claude Code 설정 (`.claude/`)

| 파일                                                             | 역할                                                                                                                                                                    |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings.json`                                                  | 훅 등록, 권한(규칙 파일 편집은 확인, `git add -A`·`.env` 읽기 금지, 검증 명령 허용)                                                                                     |
| `hooks/lint-edited.mjs`                                          | PostToolUse(Edit·Write): 고친 파일에 eslint + 구조 + 우회 표식 검사. 실패 시 exit 2 로 Claude 에게 오류를 돌려준다                                                      |
| `hooks/verify-on-stop.mjs`                                       | Stop: ts/tsx 를 바꿨으면 typecheck + 관련 테스트. 실패하면 한 번 더 일하게 한다(무한 반복 방지 `stop_hook_active`)                                                      |
| `hooks/review-gate.mjs`                                          | Stop: 이번 diff 를 `agents/reviewer.md` 기준으로 `claude -p`(읽기 전용) 리뷰, FAIL 이면 종료를 막는다. 같은 diff 는 다시 보지 않는다. CLI 실패 시 경고만(docs/rules.md) |
| `rules/*.md`                                                     | 경로별 규칙. 해당 경로 파일을 열면 자동으로 붙는다                                                                                                                      |
| `skills/new-upstream`, `new-entity`, `new-feature`, `new-screen` | 새 코드를 만드는 절차                                                                                                                                                   |
| `agents/reviewer.md`                                             | 읽기 전용 리뷰어. lint 가 못 보는 것(근본 원인, 중복 판단)을 본다                                                                                                       |

훅은 Node 스크립트라 추가 런타임(python 등)이 필요 없다.

## 4. git 훅 (lefthook)

`pnpm install` 때 `prepare` 가 `lefthook install` 을 실행한다(`.git` 이 있을 때만).

- pre-commit: 스테이징된 파일에 prettier + eslint(고칠 수 있는 것은 고쳐서 다시 스테이징), 우회 표식 검사
- pre-push: `pnpm verify`

## 5. CI 는 없다

검사는 로컬 git 훅이 맡는다(pre-push 의 `pnpm verify`). 과제 저장소라 같은 검사를 GitHub Actions 에서 한 번 더 돌리지 않는다.
e2e(`pnpm e2e`)는 UI 를 바꿨으면 로컬에서 돌린다 — 카카오 요청은 테스트가 `page.route` 로 가로채 고정 응답을 주므로 실제 키가 필요 없다(`playwright.config.ts`).

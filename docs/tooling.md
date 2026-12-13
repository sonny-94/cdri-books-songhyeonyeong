# 도구 — 의존성, 훅

## 1. 런타임

- Node 22 (`.nvmrc`, `engines.node >=22`), npm(Node 22 에 들어 있는 npm 10).
- TypeScript 5.9. typescript-eslint 가 지원하는 범위(< 6.1)로 묶어 둔다. TS 7 로 올리려면 typescript-eslint 지원부터 확인한다.

## 2. 의존성 설치 정책 (`package.json`, `package-lock.json`)

- 버전은 `package-lock.json` 에 고정한다. 하위 의존성까지 같은 버전이 설치된다. 처음 받은 사람은 `npm install`(또는 lock 그대로 `npm ci`).
- 새 의존성은 공개된 지 며칠 지난 버전을 고른다. 탈취된 계정으로 올린 악성 버전은 보통 며칠 안에 신고돼 내려간다. 넣을 때 `npm view <패키지> time` 으로 배포일을 확인한다.
- `overrides`: `eslint-plugin-jsx-a11y`·`eslint-plugin-react` 는 아직 peer 로 eslint 9 까지만 적어 두었다. 둘 다 eslint 10 에서 동작하고(`npm run lint` 와 `tests/eslint-rules.test.ts` 로 확인), npm 이 peer 충돌로 설치를 멈추지 않게 이 두 패키지에서만 eslint 를 프로젝트의 eslint 로 맞춘다. 전역 `legacy-peer-deps` 는 쓰지 않는다(다른 peer 충돌까지 가려진다).
- 설치 스크립트를 실행하는 패키지는 `lefthook`(git 훅 설치)과 macOS 선택 패키지 `fsevents` 뿐이다. 늘어나면 이유를 확인한다.
- `eslint-config-next` 는 쓰지 않는다. 하위 의존성 하나의 출처 증명(provenance)이 이전 버전보다 약해져 있어서, 같은 내용을 플러그인(`@next/eslint-plugin-next`, `typescript-eslint`, `eslint-plugin-react-hooks`)으로 직접 구성했다.
- 새 의존성을 넣기 전에: 표준 API·이미 있는 의존성으로 안 되는지 먼저 본다. 넣으면 `context/decisions.md` 에 이유를 남긴다.

## 3. Claude Code 설정 (`.claude/`)

| 파일                                             | 역할                                                                                                                                                                    |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings.json`                                  | 훅 등록, 권한(규칙 파일 편집은 확인, `git add -A`·`.env` 읽기 금지, 검증 명령 허용)                                                                                     |
| `hooks/lint-edited.mjs`                          | PostToolUse(Edit·Write): 고친 파일에 eslint + 구조 + 우회 표식 검사. 실패 시 exit 2 로 Claude 에게 오류를 돌려준다                                                      |
| `hooks/verify-on-stop.mjs`                       | Stop: ts/tsx 를 바꿨으면 typecheck + 관련 테스트. 실패하면 한 번 더 일하게 한다(무한 반복 방지 `stop_hook_active`)                                                      |
| `hooks/review-gate.mjs`                          | Stop: 이번 diff 를 `agents/reviewer.md` 기준으로 `claude -p`(읽기 전용) 리뷰, FAIL 이면 종료를 막는다. 같은 diff 는 다시 보지 않는다. CLI 실패 시 경고만(docs/rules.md) |
| `rules/*.md`                                     | 경로별 규칙. 해당 경로 파일을 열면 자동으로 붙는다                                                                                                                      |
| `skills/new-entity`, `new-feature`, `new-screen` | 새 코드를 만드는 절차                                                                                                                                                   |
| `agents/reviewer.md`                             | 읽기 전용 리뷰어. lint 가 못 보는 것(근본 원인, 중복 판단)을 본다                                                                                                       |

훅은 Node 스크립트라 추가 런타임(python 등)이 필요 없다.

## 4. git 훅 (lefthook)

`npm install` 때 `prepare` 가 `lefthook install` 을 실행한다(`.git` 이 있을 때만).

- pre-commit: 스테이징된 파일에 prettier + eslint(고칠 수 있는 것은 고쳐서 다시 스테이징), 우회 표식 검사
- pre-push: `npm run verify`

## 5. CI 는 없다

검사는 로컬 git 훅이 맡는다(pre-push 의 `npm run verify`). 과제 저장소라 같은 검사를 GitHub Actions 에서 한 번 더 돌리지 않는다.
e2e(`npm run e2e`)는 UI 를 바꿨으면 로컬에서 돌린다 — 카카오 대신 가짜 카카오 서버(`e2e/fake-kakao.mjs`)가 고정 응답을 주므로 실제 키가 필요 없다(`playwright.config.ts`).

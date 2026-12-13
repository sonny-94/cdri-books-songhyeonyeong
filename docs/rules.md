# 정석대로 개발하기 — 규칙, 금지 패턴, 우회 절차

이 저장소 규칙의 핵심 목적은 **"땜질 코드"가 들어오지 못하게 하는 것**이다.
땜질 코드란 증상만 가리는 코드다: 원인 대신 증상이 보이는 곳에 조건문을 덧대거나, 프레임워크 내부 동작을 건드려 경고를 지우거나, 이미 다른 곳에서 하는 일을 한 번 더 하는 코드.
이런 코드는 리뷰에서 잡기 어렵고(당장은 동작한다), 쌓이면 아무도 고치지 못한다.

## 1. 규칙

### R1. 근본 원인을 고친다

- 버그 보고는 증상을 말한다. 고치기 전에 **왜** 그런지 끝까지 따라간다.
- 고치려는 함수를 부르는 곳을 모두 찾는다(`grep`). 공통 지점에서 한 번 고치면 모든 호출자가 고쳐진다. 보고된 경로 하나만 고치면 형제 호출자는 여전히 틀린다.
- "왜 이 수정이 원인을 없애는가"를 커밋 본문에 쓴다. 설명이 "이렇게 하니 경고가 사라졌다"라면 원인을 아직 못 찾은 것이다.

### R2. 프레임워크 내부 동작에 기대지 않는다

- 금지: `next/dist/*` import, `window.next`·`__NEXT_DATA__` 같은 내부 전역, `history.state` 조작, `window.history.pushState/replaceState` 직접 호출, 라이브러리의 비공개 필드.
- 이유: 내부 동작은 문서에 없고 마이너 버전에서도 바뀐다. 바뀌면 조용히 깨진다.
- 공개 API 로 안 될 것 같으면 먼저 **이 버전의 문서**를 읽는다: `node_modules/next/dist/docs/`. 학습 데이터 속 Next 와 지금 버전은 다르다.

### R3. 죽은 코드·중복을 남기지 않는다

- 안 쓰는 파일·export·의존성은 `npm run knip` 이 실패시킨다. "나중에 쓸지도"는 지운다. 필요해지면 그때 만든다.
- 같은 판단은 한 곳에서만 한다:
  - 환경 변수 읽기는 `shared/axios/kakao-server-axios.ts` 한 곳. 카카오 인증 헤더는 `shared/axios/kakao-server-axios.ts` 의 `getKakaoServerConfig().headers` 한 곳.
  - 프록시가 열어 주는 경로는 `app/api/kakao/[...path]/route.ts` 의 `ALLOWED_PATHS` 한 곳.
  - 쿼리 키는 entity 의 `xKeys`(`bookKeys`) 한 곳.
  - 검색어 정규화(trim, 빈 값 → 검색 전)는 nuqs parser(`features/search-books/model/search-params.ts`) 한 곳. 화면 코드에서 다시 방어하지 않는다.
  - 전체 검색·상세 검색의 상호 배타는 `useBookSearch` 한 곳. 찜·검색 기록 정책은 model 순수 함수(`toggleWishlist`, `addSearchHistory`) 한 곳.
  - `next/navigation` 의 `redirect`·`permanentRedirect` 는 page·view 등 레이어 코드에서 import 하면 lint 가 막는다. 필요해지면 `src/proxy.ts` 한 곳에 둔다(지금은 없다). page 와 proxy 에 같은 redirect 를 두면 page 쪽은 영원히 실행되지 않는 죽은 코드가 된다.
- 주석 처리한 코드를 남기지 않는다. git 에 있다.
- 빈 전달 레이어를 만들지 않는다: 인자를 그대로 넘기기만 하는 훅·함수·파일 금지. feature 훅은 흐름 로직이 있을 때만(docs/architecture.md §6). repository·queries 는 엔드포인트마다 항상 둔다.

### R4. 우회가 불가피하면 근거를 남긴다

정말로 정석 방법이 없을 때(라이브러리 버그, 타입 정의 오류)만 우회한다. 그때는:

1. 이슈를 만든다(우리 저장소 또는 원인 라이브러리 저장소).
2. 우회 코드 **바로 윗줄**(또는 같은 줄)에 표식을 단다:
   ```ts
   // WORKAROUND(https://github.com/org/repo/issues/123): X 라이브러리 2.1 의 타입 정의가 null 을 빠뜨림. 2.2 에서 수정 예정 — 올리면 제거
   const value = result as unknown as Fixed
   ```
3. eslint 를 끌 때도 이유를 적는다(`-- 이유`):
   ```ts
   // WORKAROUND(https://github.com/org/repo/issues/124): 서드파티 훅이 매 렌더 새 함수를 돌려줘 의존성에 넣으면 무한 루프
   // eslint-disable-next-line react-hooks/exhaustive-deps -- 위 WORKAROUND 참고
   ```

| 우회 신호                          | 처리                                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `eslint-disable*`                  | 설명 필수(`eslint-comments/require-description`), 전체 끄기 금지, 쓸모없어진 disable 은 에러 + `WORKAROUND(...)` 표식 필수 |
| `@ts-expect-error`                 | 설명 10자 이상 + `WORKAROUND(...)` 표식 필수                                                                               |
| `as unknown as`                    | `WORKAROUND(...)` 표식 필수                                                                                                |
| `@ts-ignore`, `@ts-nocheck`, `any` | 금지                                                                                                                       |
| `suppressHydrationWarning`         | `WORKAROUND(...)` 표식 필수(테마 스크립트처럼 서버·클라이언트가 정말 달라야 할 때만)                                       |

### 땜질 신호 — lint 가 바로 막는 것 (`eslint.config.mjs`, 예시는 `tests/eslint-rules.test.ts` "[땜질]")

| 신호                                                                                             | 왜 땜질인가                                                         | 정석                                                                                                                 |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `window.history.*`, `history` 전역, `History.prototype`                                          | 라우터 밖에서 URL·기록을 바꿔 증상(hydration 경고 등)을 덮는다      | nuqs, next/link, useRouter                                                                                           |
| `__NEXT*`, `__PRIVATE_NEXTJS*` 식별자·문자열 키, `window.next`, `next/dist/*`                    | 프레임워크 내부 구현은 마이너 버전에서도 바뀐다                     | 공개 API, 이 버전의 문서(`node_modules/next/dist/docs`)                                                              |
| 공용 코드(views·widgets·features·entities·shared)의 `typeof window`/`typeof document`/`isServer` | 한 코드가 환경마다 다르게 동작해 hydration 불일치·SSR 버그를 숨긴다 | 서버 일은 app(page·route), 브라우저 일은 클라이언트 컴포넌트·effect. 예외는 환경 경계 파일 2곳(`ENV_BOUNDARY_FILES`) |
| `setTimeout(fn)`/`setTimeout(fn, 0)`, `queueMicrotask`, `new Promise(r => setTimeout(r, n))`     | 실행 순서를 미뤄 경쟁을 피한다 — 원인은 남는다                      | 기다릴 조건(상태·promise·이벤트)을 직접 기다린다                                                                     |
| 빈 `catch {}`(주석만 있어도), `.catch(() => {})`, `.catch(() => null/undefined)`                 | 실패를 삼켜 원인이 사라진다                                         | `logError` 로 남기고 처리하거나 던진다                                                                               |
| non-null 단언 `!`                                                                                | "null 이 아닐 것"이라는 추측을 강요한다                             | 좁히기(if, `??`, zod)                                                                                                |
| `@ts-ignore`·`@ts-nocheck`·`any`                                                                 | 타입 오류를 숨긴다                                                  | 타입을 고친다. 불가피하면 `@ts-expect-error` + 설명 + WORKAROUND                                                     |

### lint 가 못 보는 땜질 — 리뷰 게이트

증상 위치 수정, 같은 판단 중복, 테스트 기대값을 현재 동작에 맞춘 수정은 문법으로 판별할 수 없다.
Claude Code 가 턴을 끝낼 때 Stop 훅 `.claude/hooks/review-gate.mjs` 가 이번 diff 를 `.claude/agents/reviewer.md` 기준으로 읽기 전용 리뷰하고, **FAIL 이면 끝내지 못하게 막는다**.

- 같은 diff 는 다시 검토하지 않는다. FAIL 뒤 아무것도 고치지 않고 다시 끝내려 하면 막지 않는다 — 리뷰어와 의견이 다르면 고치지 말고 이유를 사용자에게 보고한다.
- `claude` CLI 로 리뷰한다(로그인 필요: `claude auth login`). CLI 가 없거나 실패하면 막지 않고 경고를 남긴다. `REVIEW_GATE=off` 로 끄고, `REVIEW_GATE_MODEL` 로 모델을 바꾼다.
- 사람이 커밋할 때는 같은 체크리스트(§3)로 직접 본다. CI 는 없고, 기계 검사는 lefthook(pre-commit, pre-push 의 `npm run verify`)이 맡는다.

표식 검사는 `scripts/check-workarounds.mjs`(`npm run lint` 에 포함). 표식이 있으면 `grep -rn "WORKAROUND(" src` 로 모두 찾아 이슈가 닫혔는지 주기적으로 확인하고 걷어낸다.

### R5. 검사를 통과시키려고 검사를 약하게 만들지 않는다

- lint 가 실패하면 **파일을 옮기거나 import 를 고친다.** 규칙을 끄지 않는다.
- 테스트가 실패하면 코드를 고친다. 기대값을 지금 동작에 맞춰 바꾸는 것은 "버그를 사양으로 굳히는" 일이다.
- 규칙이 정말 틀렸다고 생각하면 이유를 적어 사람에게 제안한다. lint 설정·검사 스크립트·`.claude/` 를 고치는 것은 Claude Code 권한 설정에서 사용자 확인을 받게 되어 있다.

## 2. 실제로 있었던 땜질과 막는 장치

| 사례                                                                                                                   | 왜 문제인가                                                                 | 정석                                                                                           | 막는 장치                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 서버 컴포넌트가 `x-forwarded-host` 로 자기 `/api` 주소를 만들어 HTTP 호출                                              | 네트워크 왕복 추가, 위조 가능한 헤더로 서버가 요청 → SSRF                   | 서버는 서버 인스턴스(`getServerKakaoApi()`)로 카카오를 직접, 브라우저는 `/api/kakao` 로 부른다 | `no-restricted-syntax`(x-forwarded-*, axios.create), `no-restricted-imports`(axios), `no-restricted-globals`(fetch), `kakaoAxios` 서버 호출 시 런타임 에러 |
| pushState 후 새로고침 hydration 경고를 "페이지를 떠날 때 Next 내부 history 상태 지우기"로 덮음                         | 원인(서버·클라이언트가 URL 을 다르게 읽음)은 그대로, Next 업데이트 때 깨짐  | URL 상태는 nuqs parser 하나(`bookSearchParsers`)로 읽고 쓴다                                   | `window.history`·`history` 전역 금지, e2e 가 새로고침 시 콘솔 에러를 실패 처리                                                                             |
| SSR 중 서버가 그릴 수 없는 영역(브라우저 저장소, 서버 prefetch 실패)을 `useIsClient`/`useCanRenderQuery` 게이트로 덮음 | 서버·클라이언트 렌더가 어긋나고, 왜 서버에서 못 그리는지가 코드에 안 남는다 | 그 영역을 `next/dynamic` `ssr:false` 의 `*ClientOnly.tsx` 로 분리                              | `no-restricted-syntax`(게이트 hook 선언·호출)                                                                                                              |
| `proxy.ts` 와 `page.tsx` 에 같은 redirect                                                                              | page 쪽은 영원히 실행 안 되는 죽은 코드, 둘이 어긋나면 버그                 | redirect 는 proxy 한 곳                                                                        | 레이어 코드의 `redirect` import 금지, knip                                                                                                                 |

각 사례는 `tests/eslint-rules.test.ts` 의 `MUST_FAIL` 케이스로 들어 있다("서버가 요청 헤더로 자기 /api 주소를 만들어 호출", "hydration 불일치를 history 상태 조작으로 덮음", "클라이언트 전용 렌더 게이트…", "page 에서 redirect import…"). 규칙이 풀리면 테스트가 실패한다.

## 3. 리뷰 체크리스트 (lint 가 못 보는 것)

`.claude/agents/reviewer.md` 가 이 목록으로 diff 를 본다. 사람 리뷰도 같은 목록을 쓴다.

- [ ] 고친 위치가 원인이 있는 곳인가, 증상이 보인 곳인가
- [ ] 같은 판단(검색어 정규화, 찜 여부, 변환)이 두 곳 이상에 생기지 않았나
- [ ] 인자를 그대로 넘기기만 하는 훅·함수·파일(빈 전달 레이어)이 생기지 않았나
- [ ] 새 `WORKAROUND` 에 실제 이슈 링크와 제거 조건이 있나
- [ ] 테스트 기대값을 현재 동작에 맞춰 바꾸지 않았나, 새 테스트가 버그 동작을 사양으로 굳히지 않았나
- [ ] 에러를 삼키는 `catch {}`, 의미 없는 기본값(`?? []`)으로 실패를 숨기지 않았나
- [ ] 새 엔드포인트가 프록시 허용 목록, 스키마, 쿼리 키와 짝이 맞나
- [ ] 문서가 코드와 같은가

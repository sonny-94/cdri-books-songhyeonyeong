# 검증과 테스트

## 1. 명령

| 명령             | 하는 일                                           | 언제                       |
| ---------------- | ------------------------------------------------- | -------------------------- |
| `pnpm typecheck` | `next typegen`(라우트 타입 생성) → `tsc --noEmit` | 항상                       |
| `pnpm lint`      | eslint → `check-structure` → `check-workarounds`  | 항상                       |
| `pnpm test`      | vitest (단위 + 프록시 + lint 규칙 테스트)         | 항상                       |
| `pnpm knip`      | 안 쓰는 파일·export·의존성                        | 항상                       |
| `pnpm verify`    | 위 넷을 순서대로. **완료 기준**                   | 커밋 전                    |
| `pnpm e2e`       | Playwright(운영 빌드, 카카오 응답은 가로채기)     | UI·데이터 흐름을 바꿨을 때 |
| `pnpm build`     | 운영 빌드                                         | 배포 설정을 바꿨을 때      |

판단은 **exit code** 로 한다. `| tail` 로 출력을 자르면 실패가 가려지니 쓰지 않는다.

## 2. 무엇을 어떻게 테스트하나

| 대상                        | 방식                                                                           | 예                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| 순수 로직(변환, 정책, 분류) | vitest, 대상 옆 `*.test.ts`                                                    | `book.test.ts`, `wishlist.test.ts`, `search-history.test.ts`, `classify-error.test.ts`, `cn.test.ts` |
| 브라우저 저장소             | localStorage 를 바꿔 끼워 검증·fallback·구독 알림·같은 참조                    | `shared/lib/storage-store.test.ts`                                                                   |
| api 클라이언트              | axios 어댑터를 바꿔 끼워 카카오 응답·에러 바디·시간 초과·연결 실패 분류        | `shared/axios/create-axios.test.ts`                                                                  |
| 프록시                      | `fetch` 를 바꿔 끼워 KakaoAK 헤더, 허용 목록 밖 404, 응답 그대로 전달, 504/502 | `tests/kakao-proxy.test.ts`                                                                          |
| 아키텍처 규칙               | 금지 코드를 실제로 lint 해서 기대 규칙이 걸리는지                              | `tests/eslint-rules.test.ts`                                                                         |
| 검사 스크립트               | 통과/실패 입력                                                                 | `tests/check-workarounds.test.ts`                                                                    |
| 화면 흐름                   | Playwright, 사용자 관점(role·label 로 찾기)                                    | `e2e/` — 검색·상세 검색·찜·검색 기록 시나리오 추가 예정                                              |

- **테스트 이름은 무엇이 깨졌는지 말한다.** "works" 가 아니라 "이미 있는 검색어는 중복 없이 맨 앞으로 옮긴다".
- 픽스처는 실제 계약(카카오 API 문서·실제 응답)을 따른다. 틀린 가정을 픽스처로 굳히지 않는다.
- 컴포넌트 단위 테스트는 기본으로 두지 않는다. 화면은 e2e 로, 로직은 순수 함수(model)로 꺼내 단위 테스트한다.

## 3. e2e 규칙

- 운영 빌드(`next build && next start`, 포트 3100)로 돈다(`playwright.config.ts`). hydrate 시점이 실제와 같고, hydration 오류는 운영에서도 콘솔 에러(React #418 등)로 나온다. dev 서버는 첫 컴파일이 느려 hydrate 전에 클릭이 들어가는 등 실제와 다른 경쟁이 생긴다.
- **브라우저의 카카오 요청은 가로챈다.** 브라우저의 `/api/proxy/kakao/...` 요청을 테스트가 `page.route` 로 가로채 고정 응답을 준다. 그래서 실제 REST API 키 없이 돈다 — config 는 서버 env 검증을 통과할 더미 값만 준다.
- **서버 첫 페이지 요청은 가로챌 수 없다.** `?q` 가 있는 URL 로 바로 들어가면 서버가 카카오를 직접 부르는데(`page.route` 밖), 더미 키라 실패해 `app/error.tsx` 가 보인다. 그래서 검색 시나리오는 `/` 에서 검색어를 입력해 시작한다(브라우저 → 프록시 → `page.route`). 서버 렌더 성공 경로(HTML 에 결과가 들어 있는지)는 실제 키로 수동 확인한다.
- 고정 응답은 카카오 응답 모양(`meta`, `documents`)을 따른다. 페이지별 응답을 주면 무한 스크롤도 검증할 수 있다. 실패 응답(`{ errorType, message }`, 502/504)으로 영역 경계도 검증한다.
- 콘솔 에러가 없어야 통과한다. hydration 불일치가 콘솔 에러로 나오기 때문이다. 실패가 예상되는 테스트만 그 메시지를 허용한다.
- localStorage(찜·검색 기록)는 테스트마다 새 브라우저 컨텍스트라 비어 있다. 미리 채워야 하면 `addInitScript` 로 넣는다.
- 처음 한 번 브라우저 설치: `pnpm exec playwright install chromium-headless-shell`.

## 4. 새 lint 규칙을 추가할 때

1. `tests/eslint-rules.test.ts` 의 `MUST_FAIL` 에 막아야 할 코드를 먼저 넣고 실패하는지 본다.
2. `eslint.config.mjs` 에 규칙을 넣는다. 같은 규칙 이름을 새 블록에서 다시 설정하지 말고 `restrictedImports()`/`restrictedSyntax()` 함수에 추가한다.
3. 허용해야 할 코드도 케이스로 넣는다.
4. `docs/rules.md` 에 이유를 쓴다.

# 검증과 테스트

## 1. 명령

| 명령                | 하는 일                                           | 언제                                       |
| ------------------- | ------------------------------------------------- | ------------------------------------------ |
| `npm run typecheck` | `next typegen`(라우트 타입 생성) → `tsc --noEmit` | 항상                                       |
| `npm run lint`      | eslint → `check-structure` → `check-workarounds`  | 항상                                       |
| `npm test`          | vitest (단위 + 프록시 + lint 규칙 테스트)         | 항상                                       |
| `npm run knip`      | 안 쓰는 파일·export·의존성                        | 항상                                       |
| `npm run verify`    | 위 넷을 순서대로. **완료 기준**                   | 작업을 끝낼 때, push 때(lefthook pre-push) |
| `npm run e2e`       | Playwright(운영 빌드, 가짜 카카오 서버)           | UI·데이터 흐름을 바꿨을 때                 |
| `npm run build`     | 운영 빌드                                         | 배포 설정을 바꿨을 때                      |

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
| 화면 흐름                   | Playwright, 사용자 관점(role·label 로 찾기)                                    | `e2e/` — 검색·무한 스크롤·구매하기·상세 검색·찜·탭 이동·검색 기록·새로고침 위치                      |

- **테스트 이름은 무엇이 깨졌는지 말한다.** "works" 가 아니라 "이미 있는 검색어는 중복 없이 맨 앞으로 옮긴다".
- 픽스처는 실제 계약(카카오 API 문서·실제 응답)을 따른다. 틀린 가정을 픽스처로 굳히지 않는다.
- 컴포넌트 단위 테스트는 기본으로 두지 않는다. 화면은 e2e 로, 로직은 순수 함수(model)로 꺼내 단위 테스트한다.

## 3. e2e 규칙

- 운영 빌드(`next build && next start`, 포트 3100)로 돈다(`playwright.config.ts`). hydrate 시점이 실제와 같고, hydration 오류는 운영에서도 콘솔 에러(React #418 등)로 나온다. dev 서버는 첫 컴파일이 느려 hydrate 전에 클릭이 들어가는 등 실제와 다른 경쟁이 생긴다.
- **카카오는 가짜 카카오 서버(`e2e/fake-kakao.mjs`)로 대신한다.** `playwright.config.ts` 가 가짜 서버(3101)와 앱(3100)을 띄우고 `KAKAO_API_BASE_URL` 로 가짜 서버를 가리킨다. 서버 렌더(`app/page.tsx`)와 프록시(`route.ts`)가 둘 다 그곳을 부르므로 `?q` 로 바로 열기·새로고침·탭 이동도 실제 경로대로 돈다. REST API 키는 더미 값이다.
- 검색어마다 `<검색어> 1` ~ `<검색어> 25` 25권(페이지당 10권)을 준다. 브라우저가 프록시로 보낸 요청은 픽스처의 `kakaoRequests` 로 확인한다(`e2e/fixtures.ts`).
- 고정 응답은 카카오 응답 모양(`meta`, `documents`)을 따른다. 실패 경로는 그 요청만 `page.route` 로 가로채 만든다(`search-error.spec.ts`: 다음 페이지 502 → "다시 시도"). 실패 분류 자체는 단위 테스트(`create-axios.test.ts`, `kakao-proxy.test.ts`)가 맡는다.
- 콘솔 에러가 하나라도 나면 실패한다(`e2e/fixtures.ts`). hydration 불일치가 콘솔 에러로 나오기 때문이다. 실패를 일부러 만드는 테스트만 `test.use({ allowedConsoleErrors: [/502/] })` 로 그 메시지를 허용한다.
- localStorage(찜·검색 기록)는 테스트마다 새 브라우저 컨텍스트라 비어 있다. 미리 채워야 하면 `addInitScript` 로 넣는다.
- 처음 한 번 브라우저 설치: `npx playwright install chromium-headless-shell`.

## 4. 새 lint 규칙을 추가할 때

1. `tests/eslint-rules.test.ts` 의 `MUST_FAIL` 에 막아야 할 코드를 먼저 넣고 실패하는지 본다.
2. `eslint.config.mjs` 에 규칙을 넣는다. 같은 규칙 이름을 새 블록에서 다시 설정하지 말고 `restrictedImports()`/`restrictedSyntax()` 함수에 추가한다.
3. 허용해야 할 코드도 케이스로 넣는다.
4. `docs/rules.md` 에 이유를 쓴다.

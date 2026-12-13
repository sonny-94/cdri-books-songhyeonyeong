# CERTICOS BOOKS

카카오 [다음 검색 > 책 검색 API](https://developers.kakao.com/docs/ko/daum-search/dev-guide#search-book)로 책을 찾고, 마음에 드는 책을 찜해 두는 도서 검색 서비스입니다.

## 프로젝트 개요

| 화면         | 경로        | 기능                                                                                                                                                                     |
| ------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 도서 검색    | `/`         | 전체 검색(Enter), 검색 기록(최대 8개), 상세 검색(제목·저자명·출판사), 결과 10개씩 무한 스크롤(가상 목록, 새로고침해도 위치 유지), 상세보기 펼침, 구매하기(새 탭), 찜하기 |
| 내가 찜한 책 | `/wishlist` | 찜한 시점의 책 정보를 브라우저에 저장해 보여 줌, 10개씩 무한 스크롤, 찜 해제                                                                                             |

- 검색 기록·찜 목록은 `localStorage` 에 저장해 브라우저를 다시 켜도 유지됩니다.
- 마지막 검색 주소는 `sessionStorage` 에 저장해, 찜 목록에 갔다 오거나 그 탭에서 새로고침해도 헤더의 "도서 검색"이 마지막 검색으로 돌아갑니다.
- 검색 조건은 URL(`/?q=검색어&target=publisher`)에 있어 새로고침·뒤로 가기·링크 공유에서 같은 결과를 다시 보여 줍니다.
- 전체 검색과 상세 검색은 동시에 걸리지 않습니다. 상세 검색을 하면 전체 검색창이 비워지고, 전체 검색을 하면 상세 검색 조건이 풀립니다.

## 실행 방법 및 환경 설정

Node.js 22 이상(`.nvmrc`)이 필요합니다. npm 은 Node.js 에 들어 있습니다.

```bash
npm install
cp .env.example .env   # KAKAO_REST_API_KEY 에 카카오 REST API 키를 넣습니다
npm run dev            # http://localhost:3000
```

| 환경 변수              | 설명                                                                        |
| ---------------------- | --------------------------------------------------------------------------- |
| `KAKAO_REST_API_KEY`   | 카카오 REST API 키. **서버에서만** 읽고 브라우저 번들에는 들어가지 않습니다 |
| `KAKAO_API_BASE_URL`   | 기본 `https://dapi.kakao.com`                                               |
| `KAKAO_API_TIMEOUT_MS` | 카카오 API 응답 대기 시간(ms)                                               |

`.env` 는 `.gitignore` 에 포함되어 저장소에 올라가지 않습니다.

```bash
npm run build && npm start   # 운영 빌드로 실행
npm run verify               # 타입 검사 → lint(eslint·구조 검사) → 단위 테스트 → 미사용 코드 검사(knip)
npm run e2e                  # 브라우저 테스트(운영 빌드 + 가짜 카카오 서버, 실제 키 불필요)
                             # 처음 한 번: npx playwright install chromium-headless-shell
```

| 테스트                      | 확인하는 것                                                                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 단위(`src/**/*.test.ts`)    | 응답 변환(할인가·id), 페이지 잇기(같은 책 중복 제거), 찜 토글, 검색 기록 규칙(최대 8개·중복), 에러 분류, 브라우저 저장소(localStorage·sessionStorage)                                                                          |
| 프록시(`tests/kakao-proxy`) | 키 헤더 추가, 허용 경로 밖 404, 시간 초과 504·연결 실패 502                                                                                                                                                                    |
| e2e(`e2e/`)                 | 검색·무한 스크롤·구매하기 새 탭·상세 검색, 검색 전환 중 이전 결과 유지, 검색어 지우기, 찜 → 찜 목록·새로고침 유지, 탭 이동(찜 목록에서 새로고침 포함) 후 검색 유지, 검색 기록 8개, 새로고침 위치, 다음 페이지 실패 → 다시 시도 |

## 폴더 구조 및 주요 코드 설명

[Feature-Sliced Design](https://feature-sliced.design) 레이어로 나눴습니다. 위 레이어만 아래 레이어를 import 할 수 있고(같은 레이어끼리도 금지), eslint 가 이 방향을 강제합니다.

```
src/
├─ app/                 라우트(/, /wishlist), 서버 첫 페이지 prefetch, 카카오 프록시 라우트(api/kakao/[...path])
├─ views/               화면 조립(클라이언트, features 를 배치): book-search, wishlist
├─ widgets/             여러 화면이 같이 쓰는 블록: app-header
├─ features/            사용자 행동: search-books(검색창·검색 기록·상세 검색), browse-search-results(결과 목록),
│                       browse-wishlist(찜 목록), toggle-wishlist(찜)
├─ entities/book/       책 도메인: api → repository(zod) → queries, 찜 저장소, BookRow UI
├─ shared/              axios 인스턴스(브라우저·서버)·에러 분류·로그·QueryClient·브라우저 저장소·공용 UI(Button, Select …)
└─ styles/              피그마 스타일을 옮긴 Tailwind 토큰(@theme)·typo-* 타이포그래피 클래스(app/globals.css 가 import)
```

### 데이터 흐름

```
첫 페이지(SSR)
  /?q=… ─▶ app/page.tsx(서버) ─ URL 파싱 ─ infiniteQuery
              getServerKakaoApi() ── Authorization: KakaoAK <키> ──▶ dapi.kakao.com
              성공 → 결과를 HTML 로 그리고 캐시를 HydrationBoundary 로 브라우저에 넘김
              실패 → 에러를 던져 app/error.tsx

다음 페이지·새 검색(브라우저)                         서버(Next route handler)
kakaoAxios ── GET /api/kakao/v3/search/book ──▶ 허용 경로 검사 → Authorization: KakaoAK <키> → dapi.kakao.com

공통 경로(인스턴스만 인자로 바꿔 끼움)
entities/book/api      bookApi.search(params, http) — 응답을 unknown 으로 받음
entities/book/repository  zod 로 검증하고 화면용 Book 으로 변환(id·할인가 정규화)
entities/book/queries  infiniteQueryOptions(10개씩, 최대 50페이지) — 서버·브라우저 같은 쿼리 키
features/browse-search-results  useSuspenseInfiniteQuery → BookRow 목록
```

- **API 키 보호**: 브라우저는 키를 모릅니다. 같은 origin 의 프록시(`src/app/api/kakao/[...path]/route.ts`)가 서버 환경 변수의 키를 붙여 카카오로 전달하고, 허용한 경로(`GET /v3/search/book`)만 통과시킵니다.
- **카카오 인스턴스 둘**: 브라우저용 `kakaoAxios`(프록시 경유)와 서버용 `getServerKakaoApi()`(카카오 직접, `server-only`)는 같은 `createAxios` 로 만들어 에러 변환이 같고 주소·키만 다릅니다. 서버는 키를 가지고 있으니 자기 `/api` 를 다시 부르지 않고 카카오로 바로 갑니다.
- **응답 검증**: 외부 API 응답은 `zod` 스키마로 검증한 뒤에만 화면에 쓰입니다(`src/entities/book/model/book.ts`). 모양이 다르면 에러 경계가 받습니다.
- **로딩·에러**: `Suspense` 와 영역별 `SectionErrorBoundary` 가 맡습니다. 검색 실패는 결과 영역만 실패 화면으로 바뀌고 "다시 시도"할 수 있습니다.
- **첫 페이지 SSR**: 검색어가 있는 URL 로 들어오면 서버 컴포넌트(`app/page.tsx`)가 React Query 로 첫 페이지(10건, `?page` 가 있으면 그 페이지 수만큼)를 prefetch 하고, 결과 목록까지 SSR 한 HTML 을 보냅니다. 캐시는 `HydrationBoundary` 로 넘겨 브라우저는 hydrate 후 다시 요청하지 않고, 다음 페이지부터 프록시로 받습니다. 서버 요청이 실패하면 에러를 던져 에러 화면(`app/error.tsx`)이 받습니다.
- **찜 목록**: 브라우저 저장소에만 있는 데이터라 `next/dynamic(ssr: false)`(`BrowseWishlistClientOnly`)로 브라우저에서 처음 그립니다.

### 주요 파일

| 파일                                                 | 역할                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `src/features/search-books/model/search-params.ts`   | URL 검색 조건(nuqs parser). 빈 검색어·잘못된 target 정규화                                 |
| `src/features/search-books/hooks/use-book-search.ts` | 전체 검색/상세 검색 정책(서로 초기화)                                                      |
| `src/features/search-books/model/search-history.ts`  | 검색 기록 규칙(최대 8개, 중복 없이 최근 순) — 순수 함수 + 테스트                           |
| `src/shared/lib/storage-store.ts`                    | 브라우저 저장소(localStorage·sessionStorage). zod 로 검증하고 깨진 값은 버림, 탭 간 동기화 |
| `src/entities/book/model/wishlist.ts`                | 찜 목록(찜한 시점 스냅샷 저장)                                                             |
| `src/entities/book/ui/BookRow/BookRow.tsx`           | 결과 한 줄과 상세보기 펼침(원가·할인가, 구매하기)                                          |
| `src/shared/ui/InfiniteScrollTrigger`                | IntersectionObserver 로 목록 끝에서 다음 페이지 요청                                       |
| `src/shared/ui/VirtualList`                          | 창 스크롤 가상 목록, 새로고침 때 보던 줄로 복원                                            |
| `src/app/api/kakao/[...path]/route.ts`               | 프록시: 허용 경로 검사, 키 헤더 추가(시간 초과 504, 연결 실패 502)                         |
| `src/shared/axios/kakao-server-axios.ts`             | 환경 변수 검증, 서버에서 카카오를 직접 부르는 인스턴스(첫 페이지 SSR 용)                   |

## 라이브러리 선택 이유

| 라이브러리                                 | 이유                                                                                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Next.js (App Router)                       | API 키를 숨기는 서버 프록시를 같은 프로젝트의 route handler 로 둘 수 있고, 검색 결과 첫 페이지까지 서버에서 그려 첫 화면이 빠릅니다 |
| React Query (TanStack Query v5)            | 과제 필수. 무한 스크롤(`useSuspenseInfiniteQuery`), 검색어별 캐시, 재시도 정책을 직접 구현하지 않고 선언적으로 씁니다               |
| axios                                      | 인스턴스·인터셉터로 카카오 에러 응답(`{errorType, message}`)을 한 곳에서 앱 에러로 분류합니다                                       |
| zod                                        | 외부 API 응답과 브라우저 저장값(localStorage·sessionStorage)을 런타임에 검증하고, 같은 스키마에서 TypeScript 타입을 얻습니다        |
| nuqs                                       | 검색 조건을 URL 상태로 타입 안전하게 읽고 씁니다. 새로고침·뒤로 가기에서도 검색 결과가 유지됩니다                                   |
| Tailwind CSS v4 + cva + tailwind-merge     | 피그마 색·타이포를 `@theme` 토큰과 `typo-*` 클래스로 옮겨 디자인 값을 한 곳에서 관리하고, 버튼 변형은 cva 로 선언합니다             |
| TanStack Virtual                           | 이어 받은 목록이 길어져도 화면 근처 줄만 그립니다. 상세보기 펼침처럼 줄 높이가 바뀌어도 재서 위치를 맞춥니다                        |
| Radix UI (Select·Popover·Collapsible·Slot) | 스타일 없는 접근성 프리미티브. 키보드 조작·포커스 이동·바깥 클릭 닫기를 맡기고 디자인은 토큰으로 입힙니다                           |
| Vitest / Playwright                        | 도메인 규칙·저장소·프록시는 단위 테스트로, 화면 흐름은 브라우저 테스트로 검증합니다                                                 |
| ESLint(커스텀 규칙)·knip·lefthook          | 레이어 import 방향, 쿼리 훅 사용 규칙, 미사용 코드를 도구로 막고 커밋·푸시 전에 자동 검사합니다                                     |

## 강조하고 싶은 기능

1. **API 키를 브라우저에 노출하지 않는 프록시** — `NEXT_PUBLIC_` 변수를 쓰지 않고, 서버 route handler 가 허용한 엔드포인트에만 키를 붙여 전달합니다. 프록시 동작(헤더 추가, 허용 목록, 504/502)은 테스트로 고정했습니다(`tests/kakao-proxy.test.ts`).
2. **검색 결과 SSR** — 새로고침·공유 링크처럼 검색어가 있는 URL 은 서버가 카카오를 직접 불러 첫 페이지를 prefetch 하고 결과 목록까지 SSR 합니다. 캐시는 `HydrationBoundary` 로 넘겨 브라우저는 hydrate 후 다시 요청하지 않고, 다음 페이지부터 프록시로 받습니다. 브라우저·서버 인스턴스를 인자로 바꿔 끼울 뿐 api·repository·queries 는 하나입니다. 서버 요청이 실패하면 에러 화면(`app/error.tsx`)이 받습니다.
3. **URL 이 검색 상태의 단일 출처** — 검색어·상세 검색 조건이 URL 에 있어 새로고침·뒤로 가기·링크 공유가 그대로 동작하고, 전체 검색과 상세 검색의 상호 초기화도 URL 한 곳에서 처리됩니다. 서버와 브라우저가 같은 parser 로 URL 을 읽습니다.
4. **검증된 저장소** — 검색 기록·찜 목록은 zod 스키마로 검증하는 `createStorageStore` 를 거칩니다. 저장값이 깨져도 앱이 죽지 않고, 다른 탭에서 찜하면 바로 반영됩니다(`useSyncExternalStore`).
5. **재사용 가능한 컴포넌트와 디자인 토큰** — Button·Select·Popover·EmptyState·BookRow 등은 props 만 받는 Pure UI 로 나눴고, 색·글꼴·간격은 피그마 스타일 가이드를 옮긴 토큰으로만 씁니다. Select·Popover·상세보기 펼침은 Radix 로 키보드·포커스 접근성을 갖췄고, 최근 검색어는 WAI-ARIA combobox 패턴(↑↓·Enter·Esc)으로 만들었습니다.
6. **규칙을 도구로 강제** — FSD 레이어 방향, `useQuery` 대신 Suspense 훅, `process.env` 는 `shared/axios/kakao-server-axios.ts` 에서만(빌드 때 치환되는 `NODE_ENV` 제외) 등 설계 규칙을 eslint 커스텀 규칙과 구조 검사 스크립트로 막고, 그 규칙 자체도 테스트합니다(`tests/eslint-rules.test.ts`).

### 사용하면서 신경 쓴 부분

| 항목             | 내용                                                                           |
| ---------------- | ------------------------------------------------------------------------------ |
| 검색어 지우기    | 입력한 글자가 있으면 X 버튼으로 입력창만 비웁니다(결과는 그대로)               |
| 검색 기록 선택   | 글자 위가 아니라 행 어디를 눌러도 그 검색어로 검색합니다                       |
| 찜 하트 가독성   | 밝은 표지 위에서도 보이도록 하트에 옅은 그림자를 넣었습니다                    |
| 검색 전환        | 새 결과가 올 때까지 이전 결과를 유지해 검색마다 스켈레톤으로 깜빡이지 않습니다 |
| 마지막 검색 유지 | 찜 목록에 갔다 와도, 그 탭에서 새로고침해도 마지막 검색으로 돌아옵니다         |
| 보던 위치 복원   | 새로고침하면 이어 받은 페이지 수만큼 다시 그려 보던 줄로 돌아갑니다            |
| 중복 책 제거     | 카카오가 다음 페이지에 같은 책을 다시 줘도 한 번만 보입니다                    |
| 다음 페이지 실패 | 같은 요청을 되풀이하지 않고 목록 아래에 "다시 시도" 버튼을 보입니다            |

## 성능 최적화

| 항목         | 방법                                                                                                                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 첫 화면(SSR) | 검색어가 있는 URL 은 서버 컴포넌트(`app/page.tsx`)가 React Query 로 첫 페이지를 prefetch 하고, 결과 목록까지 SSR 한 HTML 을 보냅니다. 캐시는 `HydrationBoundary` 로 넘겨 hydrate 후 다시 요청하지 않습니다. 서버는 프록시를 거치지 않고 카카오로 바로 갑니다 |
| 긴 목록      | `@tanstack/react-virtual` 로 화면 근처 줄만 DOM 에 둡니다. 수백 건을 이어 받아도 DOM 크기가 일정합니다                                                                                                                                                       |
| 다음 페이지  | `IntersectionObserver` 로 목록 끝 200px 전에 미리 요청합니다(스크롤 이벤트마다 위치 계산 없음). 불러오는 중·마지막 페이지면 관찰을 끊어 중복 요청이 없습니다                                                                                                 |
| 검색 전환    | `useDeferredValue` 로 새 결과가 올 때까지 이전 결과를 유지합니다. 검색마다 스켈레톤으로 깜빡이지 않습니다 — e2e 로 확인                                                                                                                                      |
| 캐시·재시도  | 같은 조건은 60초 동안 캐시에서 바로 그리고(뒤로 가기·재검색), 창 포커스 재요청은 끕니다. 재시도는 네트워크·시간 초과·5xx 만 1회입니다                                                                                                                        |
| 이미지·폰트  | 표지는 `next/image` 로 표시 크기만큼만, 화면 밖은 lazy 로 받습니다. 표지가 없어도 같은 크기 칸으로 줄 높이가 흔들리지 않습니다. 폰트는 `next/font` 로 self-host(쓰는 굵기만)                                                                                 |

자세한 내용과 하지 않은 것(측정 없는 `memo` 덧대기 등)은 [docs/performance.md](docs/performance.md) 에 있습니다.

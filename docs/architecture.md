# 아키텍처 — 레이어와 폴더 규칙

이 문서는 "어디에 무엇을 두고, 무엇이 무엇을 import 해도 되는가"의 정본이다.
규칙은 사람이 지키는 게 아니라 **도구가 막는다.** 문서는 이유를 설명하고, 도구가 무엇을 검사하는지 알려 준다.

## 1. 레이어

Feature-Sliced Design(FSD)을 가볍게 쓴다. 위 레이어는 아래 레이어를 쓸 수 있고, 반대는 안 된다.

```
src/
  app/                                  라우팅 (Next App Router)
    page.tsx                            / → URL 읽기·서버 첫 페이지 prefetch → HydrationBoundary > BookSearchView
    wishlist/page.tsx                   /wishlist → views/wishlist
    api/kakao/[...path]/                카카오 프록시 route, GET 만 (허용 경로·키 붙여 전달)
    layout.tsx(AppHeader), error.tsx, global-error.tsx, not-found.tsx, globals.css
  views/                                화면 = 클라이언트 조립('use client'), features 배치
    book-search/                        BookSearchView
    wishlist/                           WishlistView
  widgets/                              여러 화면이 그대로 쓰는 큰 독립 블록
    app-header/                         AppHeader (로고·내비게이션)
  features/                             사용자 행동 하나
    search-books/                       SearchBooks, hooks/use-book-search·use-search-history,
                                        model/search-params(nuqs)·search-history·last-search, ui/SearchBar·DetailSearchPopover
    browse-search-results/              BrowseSearchResults · SearchResultList
    browse-wishlist/                    BrowseWishlist · BrowseWishlistClientOnly
    toggle-wishlist/                    WishlistToggle, ui/HeartButton
  entities/                             도메인 데이터
    book/                               api · repository · queries · model/book·wishlist · ui/BookRow·BookThumbnail
  shared/                               도메인을 모르는 공용 코드 (§3)
  styles/                               Tailwind 4 토큰·기본·컴포넌트 클래스 (§3)
```

| from \ to | views  | widgets | features | entities | shared |
| --------- | :----: | :-----: | :------: | :------: | :----: |
| app       |   ✅   |   ✅    |    ✅    |    ✅    |   ✅   |
| views     | 자기만 |   ✅    |    ✅    |    ✅    |   ✅   |
| widgets   |   ❌   | 자기만  |    ✅    |    ✅    |   ✅   |
| features  |   ❌   |   ❌    |  자기만  |    ✅    |   ✅   |
| entities  |   ❌   |   ❌    |    ❌    |  자기만  |   ✅   |
| shared    |   ❌   |   ❌    |    ❌    |    ❌    |   ✅   |

예외 하나: 서버 카카오 인스턴스 `shared/axios/kakao-server-axios.ts` 는 shared 에 있지만 **app 만** import 한다(lint). 서버 쪽 조립은 `app/page.tsx` 한 곳이다 — URL 을 `parseBookSearchParams`·`toBookSearchFilter`(features/search-books)로 읽고 `bookQueries.search(filter, getServerKakaoApi())` 로 첫 페이지를 받아 `HydrationBoundary` 안에 view 를 그린다(docs/data-flow.md §5). 나머지 사용처는 프록시 `app/api/kakao/[...path]/route.ts`(`getKakaoServerConfig`)다. 서버에서 쓰면 안 되는 것은 브라우저 인스턴스 `kakaoAxios`(상대 경로) 하나다 — 서버 코드는 `getServerKakaoApi()` 를 넘긴다.

**왜 이렇게 나누나**

- 아래 레이어일수록 많이 쓰이고 적게 바뀐다. 의존 방향을 한쪽으로 묶으면 바꿀 때 영향 범위가 위로만 번진다.
- 같은 레이어의 슬라이스끼리 import 하지 않으면, 슬라이스 하나를 지우거나 옮겨도 형제가 깨지지 않는다.
  둘 다 필요한 것은 아래 레이어로 내리거나, 위 레이어에서 조합한다. 예: `BookSearchView` 가 `search-books` 의 검색 조건(`filter`)을 `browse-search-results` 에 넘기고, `toggle-wishlist` 의 찜 버튼을 slot(`renderAction={(book) => <WishlistToggle book={book} />}`)으로, 페이지 수 기록을 콜백(`onLoadedPagesChange`)으로 끼운다.
- view 는 클라이언트 컴포넌트로 features 를 조립하는 자리다. 서버 일(URL 읽기·첫 페이지 prefetch)은 `app/page.tsx` 가 한다 — view 를 서버 컴포넌트로 두면 feature 끼리 잇는 slot·콜백(함수 props)을 넘길 수 없다.
- widgets 는 FSD 공식 정의대로 여러 화면에서 그대로 쓰는 큰 독립 블록만 둔다(헤더 `AppHeader`). 모든 화면에 같은 헤더는 `app/layout.tsx` 에 한 번 둔다. 한 화면에서만 쓰는 영역은 feature 로 두고 view 가 조립한다.
- 서버 전용 코드는 따로 레이어를 두지 않는다. 브라우저 인스턴스와 다른 것이 주소·키 헤더뿐이라 서버 카카오 인스턴스·env 검증을 `shared/axios/kakao-server-axios.ts` 한 파일에 둔다. 이 파일은 `import 'server-only'` 로 시작해 클라이언트 컴포넌트가 import 하면 빌드가 실패하고, lint 가 app 밖에서의 import 를 막는다.

## 2. 슬라이스 안 구조

| 레이어   | 허용 폴더                                                    | 예                                               |
| -------- | ------------------------------------------------------------ | ------------------------------------------------ |
| views    | (폴더 없음) `PascalCase.tsx` + kebab-case `.ts` + `index.ts` | `views/book-search/BookSearchView.tsx`           |
| widgets  | `ui/ hooks/ model/` + 루트 container `.tsx`                  | `widgets/app-header/AppHeader.tsx`               |
| features | `ui/ hooks/ model/` + 루트 container `.tsx`                  | `features/search-books/hooks/use-book-search.ts` |
| entities | `model/ api/ repository/ queries/ ui/`                       | `entities/book/repository/book-repository.ts`    |

- 슬라이스 이름은 kebab-case. feature 는 동사-명사(`search-books`, `browse-search-results`, `toggle-wishlist`).
- `ui/` 아래는 `PascalCase/PascalCase.tsx` 폴더 단위(`entities/book/ui/BookRow/BookRow.tsx`). 파일 하나에 컴포넌트 하나. **props 만 받는다**(§7).
- widgets·features 슬라이스 루트의 `PascalCase.tsx` 는 앱 상태를 읽는 container 다(§7). `*ClientOnly.tsx` 도 여기 둔다.
- `hooks/` 파일은 `use-*.ts`.
- 모든 슬라이스는 `index.ts` 가 공개 API 다. 바깥에서 쓰는 것만 export 한다(쓰지 않는 export 는 knip 이 잡는다).
- 테스트는 대상 옆에 `*.test.ts` 로 둔다(`entities/book/model/wishlist.test.ts`).

## 3. shared 와 styles

| 폴더               | 내용                                                                                                                                                                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared/axios`     | `create-axios.ts`(axios.create 는 여기만, 카카오 에러 바디 → `AppError`), `kakao-axios.ts`(브라우저 인스턴스, baseURL `/api/kakao`, 브라우저 전용), `kakao-server-axios.ts`(`server-only`. env 검증·`getKakaoServerConfig`·`getServerKakaoApi`, app 만 import)                      |
| `shared/error`     | `AppError`, `classifyError`, `kindFromStatus`                                                                                                                                                                                                                                       |
| `shared/log`       | 로거(이 앱의 유일한 console 사용처)                                                                                                                                                                                                                                                 |
| `shared/query`     | `getQueryClient`(기본값, 재시도 정책)                                                                                                                                                                                                                                               |
| `shared/hooks`     | `use-storage-store.ts`(StorageStore 구독)                                                                                                                                                                                                                                           |
| `shared/lib`       | `cn.ts`(clsx + tailwind-merge), `storage-store.ts`(localStorage 한 키 + zod 검증 외부 스토어)                                                                                                                                                                                       |
| `shared/providers` | root layout 의 전역 provider(`AppProviders`: QueryClientProvider, NuqsAdapter)                                                                                                                                                                                                      |
| `shared/ui`        | 도메인 없는 UI. `ui/Name/Name.tsx` + `ui/Name/index.ts`(Button, Icon, Select, Popover, EmptyState, ResultCount, InfiniteScrollTrigger, VirtualList, SectionErrorBoundary, Skeleton). 상호작용이 있는 부품은 Radix 위에 스타일만 입힌다(Select·Popover·Slot, BookRow 의 Collapsible) |

shared 는 도메인 단어(book, wishlist…)를 모른다. 도메인이 들어가면 entities 로 옮긴다.

`styles/` 는 Tailwind 4 스타일의 정본이다(레이어가 아니라 CSS 만 둔다): `theme.css`(`@theme` 색·간격·폰트 토큰), `base.css`(기본 요소 스타일), `component.css`(피그마 텍스트 스타일 하나 = `typo-*` 클래스 하나), `utilities.css`. 컴포넌트는 토큰 클래스(`text-fg-primary`, `typo-title2`)만 쓰고, 변형은 cva(`shared/ui/Button/button-variants.ts`), 클래스 합치기는 `cn` 으로 한다.

## 4. 강제 방법

| 검사                                                                  | 도구                                                                                                                               | 위치                                      |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 레이어 방향, 같은 레이어 슬라이스 금지, barrel 강제                   | `no-restricted-imports` (슬라이스 폴더를 읽어 자동 생성)                                                                           | `eslint.config.mjs`                       |
| axios·인스턴스 import 위치, `useQuery`·`useInfiniteQuery`, `redirect` | `no-restricted-imports` (`kakao-axios` 는 `entities/*/api` 에서만, `kakao-server-axios` 는 app 에서만, `create-axios` 는 어디서나) | `eslint.config.mjs`                       |
| 상대 경로로 슬라이스 밖 탈출                                          | `local/no-relative-outside-boundary`                                                                                               | `eslint/local-plugin.mjs`                 |
| `'use client'` 파일의 서버 모듈 import                                | `local/no-server-import-in-client`                                                                                                 | 〃                                        |
| `kakao-server-axios` 의 `server-only` 누락                            | `local/require-server-only`                                                                                                        | 〃                                        |
| 파일 이름 = 컴포넌트 이름                                             | `local/component-matches-file-name`                                                                                                | 〃                                        |
| default export, `'use server'`, 서버/브라우저 분기                    | `no-restricted-syntax`                                                                                                             | `eslint.config.mjs`                       |
| `ui/` 의 조회·mutation 훅, entity queries·api·repository              | `no-restricted-syntax` (블록 `pure-ui`)                                                                                            | `eslint.config.mjs`                       |
| 폴더·파일 위치와 이름                                                 | 스크립트                                                                                                                           | `scripts/check-structure.mjs`             |
| 컴포넌트·파일 이름·TS·import 정렬                                     | eslint(react, react-refresh, check-file, jsx-a11y, simple-import-sort, typescript-eslint)                                          | `eslint.config.mjs` — docs/conventions.md |
| 규칙이 실제로 막는지                                                  | vitest                                                                                                                             | `tests/eslint-rules.test.ts`              |

**규칙이 조용히 풀리는 것 막기.** ESLint flat config 는 같은 규칙을 뒤 블록이 덮어쓴다. 블록을 하나 추가해 `no-restricted-imports` 를 걸면 앞 블록의 레이어 금지가 사라진다.
그래서 `eslint.config.mjs` 는 파일 묶음마다 "그 파일에 걸릴 전체 목록"을 함수로 계산해 넣고, `tests/eslint-rules.test.ts` 가 금지해야 할 코드를 실제로 lint 해서 확인한다.
규칙을 바꾸면 이 테스트에 케이스를 추가한다.

## 5. 새 코드를 어디에 둘까

1. 서버에서만 돌아야 하나 → 카카오 키·주소는 `shared/axios/kakao-server-axios.ts`, 프록시는 `app/api/kakao/[...path]/route.ts`
2. 도메인 데이터의 모양·조회·저장인가(책 스키마, 찜 목록 저장) → `entities/<domain>`
3. 사용자가 하는 행동 하나인가(검색, 결과 목록 보기, 찜 토글) → `features/<verb-noun>`
4. 여러 화면이 그대로 쓰는 큰 독립 블록인가(헤더) → `widgets/<name>`
5. 화면 하나의 배치, feature 끼리 잇기인가 → `views/<screen>`
6. URL 을 읽어 서버에서 첫 데이터를 받나 → `app/<route>/page.tsx`
7. 도메인을 모르는 도구인가 → `shared/`

애매하면 아래 레이어에 두고, 두 번째 사용처가 생길 때 옮긴다. 미리 일반화하지 않는다.

page.tsx 는 서버 쪽 조립만 한다: URL 읽기·첫 페이지 prefetch 후 `HydrationBoundary` 안에 view 하나를 그린다. 화면 배치·feature 조립은 view 에 둔다.

## 6. 빈 전달 레이어 금지

레이어는 **할 일이 있을 때만** 거친다. 인자를 그대로 넘기기만 하는 훅·함수·파일은 읽는 사람에게 한 단계를 더 따라가게 할 뿐 아무것도 지키지 않는다.

| 층                                | 언제 만드나                                                                          | 예                                                                                                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository + queries              | 엔드포인트가 있으면 **항상**. 호출 + zod 검증, 쿼리 키 관리 지점이라 생략하지 않는다 | `entities/book/repository`, `entities/book/queries`                                                                                                               |
| feature 훅(유즈케이스 훅)         | 흐름 로직이 있을 때만: 중복 실행 방지, 여러 상태 조합, 정책 판단                     | `features/search-books/hooks/use-book-search.ts`(전체 검색·상세 검색 상호 배타, history `push` 고정), `use-search-history.ts`(저장 정책을 model 순수 함수에 위임) |
| (만들지 않음) 단순 조회를 감싼 훅 | container 에서 `useSuspenseInfiniteQuery(bookQueries.search(filter))` 를 바로 쓴다   | `features/browse-search-results/SearchResultList.tsx`                                                                                                             |

```ts
// ✗ 만들지 않는다 — 인자를 그대로 넘길 뿐이다
export const useBookSearchResult = (filter: BookSearchFilter) =>
  useSuspenseInfiniteQuery(bookQueries.search(filter))

// ✓ container 에서 바로
const { data } = useSuspenseInfiniteQuery(bookQueries.search(filter))
```

나중에 흐름 로직이 생기면 그때 훅으로 꺼낸다. 안 쓰는 export·파일은 knip 이 `npm run verify`(pre-push)에서 실패시키고, 전달만 하는 층은 리뷰어 에이전트 체크리스트가 본다(lint 로는 판별하기 어렵다).

## 7. Pure UI — 앱 상태는 container 에서, `ui/` 는 props 만

화면을 갈라지게 하는 앱 상태(서버 데이터, URL 상태, 브라우저 저장값)는 **섹션 진입 컴포넌트(container)** 에서만 읽는다. 그 아래 `ui/` 컴포넌트는 props 만 받는다.

| 자리                                                           | 하는 일                                                                                                                               | 예                                                                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| container — views, widgets·features 슬라이스 루트 `<Name>.tsx` | `useSuspenseInfiniteQuery`·URL 상태 훅(`useBookSearch`)·`useStorageStore` 를 쓰고, 결과를 props 로 내려 준다                          | `features/browse-search-results/SearchResultList.tsx`, `features/toggle-wishlist/WishlistToggle.tsx` |
| `ui/<Name>/<Name>.tsx`                                         | props 로 그린다. UI 자신의 상태(팝오버 열림, 입력 중인 값)는 `useState` 로. 사용자 행동은 콜백 props(`onToggle`, `onSearch`)로 알린다 | `entities/book/ui/BookRow`(`wishlistSlot`), `features/toggle-wishlist/ui/HeartButton`, `shared/ui/*` |

**이유.** 상태를 읽는 곳이 섹션마다 한 군데면, 화면 분기를 찾을 때 container 만 보면 된다. `ui/` 는 props 조합만으로 모든 상태를 그릴 수 있어 테스트·미리보기가 쉽다.

**lint**(`eslint.config.mjs` 블록 `pure-ui`): `src/{widgets,features,entities,shared}/**/ui/**` 에서 `useSuspenseQuery`·`useQuery`·`useMutation`(+ `Queries`·`InfiniteQuery` 변형)과 `*Queries`·`*Keys`·`*Api`·`*Repository` import, `queries/`·`api/`·`repository/` 경로 import 를 막는다. 테스트: `tests/eslint-rules.test.ts` 의 `[Pure UI]`.

**표시 조건 계산이 생기면 view model 로.** 상태 여러 개를 조합해 무엇을 보일지 정하는 계산이 container 에 쌓이면, 순수 함수 `to<Name>ViewModel(state)` 로 꺼내 같은 슬라이스 `model/` 에 두고 단위 테스트한다. container 는 상태를 읽어 이 함수에 넘기고, 결과를 `ui/` 에 props 로 준다. 조건이 한두 개면 만들지 않는다(§6 빈 전달 레이어 금지). 지금 화면은 조건이 "검색 전인가·결과가 비었나" 정도라 view model 이 없다.

**후속(지금은 도입하지 않음)**: `ui/` 가 props 만 받으므로 Storybook 으로 상태 조합 grid(빈 결과·로딩·에러·찜 여부별)를 만들 수 있다. 표시 조건이 많은 화면이 생기면 도입을 검토한다.

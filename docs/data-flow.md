# 데이터 흐름

## 1. 한눈에

```
카카오 책 검색 — 첫 페이지는 서버, 이후는 브라우저
  요청(?q·?target·?page) → app/page.tsx (async 서버 컴포넌트)
            ├ parseBookSearchParams → toBookSearchFilter       (클라이언트 hook 과 같은 parser·함수)
            ├ ?q 있음: fetchInfiniteQuery({ ...bookQueries.search(filter, getServerKakaoApi()), pages: ?page ?? 1 })
            │          → bookRepository → bookApi → 서버 인스턴스 ─► 카카오 Open API (KakaoAK <키>, 직접)
            │    실패 → 던짐 → app/error.tsx
            └ <HydrationBoundary state={dehydrate(queryClient)}><BookSearchView/>  (결과가 HTML 에)
  views/BookSearchView ('use client', 서버에서도 렌더)
            ├ useBookSearch() → filter, setLoadedPages
            ├ <SearchBooks/>                                  (nuqs 로 ?q·?target 읽기, 검색 기록)
            └ <BrowseSearchResults filter onLoadedPagesChange renderAction={(book) => <WishlistToggle book={book}/>}/>
                 ?q 없음 → 빈 상태
  브라우저: useSuspenseInfiniteQuery(bookQueries.search(filter))  — 같은 쿼리 키라 서버가 받은 첫 페이지를 이어받는다
            다음 페이지·새 검색 → bookRepository → bookApi → kakaoAxios → /api/kakao/v3/search/book
            ─► 프록시(src/app/api/kakao/[...path]/route.ts, Authorization: KakaoAK <키>) ─► 카카오 Open API

찜 목록·검색 기록 (브라우저 저장소)
  요청 → app/wishlist/page.tsx → views/WishlistView ('use client')
            └ <SectionErrorBoundary> → <BrowseWishlistClientOnly renderAction=…/> (next/dynamic ssr:false)
  브라우저: useStorageStore(wishlistStore) ── localStorage(zod 검증)
```

카카오 인스턴스는 둘이다. 브라우저는 키를 가질 수 없어 프록시를 거치고(§3), 서버는 키를 가지고 있어 카카오를 직접 부른다. 찜 목록은 브라우저 저장소에만 있어 브라우저에서 처음 그린다(§7).

## 2. 계층별 책임

| 계층           | 파일                                                                                   | 책임                                                                                 | 하지 않는 것                                         |
| -------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| axios 인스턴스 | `shared/axios/create-axios.ts`, `kakao-axios.ts`, `shared/axios/kakao-server-axios.ts` | `axios.create`(여기서만), 주소·타임아웃·헤더, 카카오 에러 바디 → `AppError` 인터셉터 | 도메인 경로, 화면 표시·console, baseURL 을 보고 분기 |
| api            | `entities/book/api/book-api.ts`                                                        | 인스턴스를 인자로 받는다(기본값 `kakaoAxios`). URL·메서드·파라미터만. 반환 `unknown` | 검증, 변환, 에러 처리                                |
| repository     | `entities/book/repository/book-repository.ts`                                          | 요청 zod 검증 → api 호출 → 응답 zod 검증·변환 → 도메인 타입(`Book`)                  | 캐시, UI 상태, try/catch·로그                        |
| queries        | `entities/book/queries/book-queries.ts`                                                | 키 팩토리 `bookKeys`, `bookQueries.search(filter, http?)` — 키에 인스턴스는 없다     | 직접 호출                                            |
| page           | `app/<route>/page.tsx`                                                                 | 서버. URL 읽기, 첫 페이지 prefetch, `HydrationBoundary` 로 view 하나                 | 화면 배치                                            |
| view           | `views/<screen>`                                                                       | `'use client'`. 제목, feature 배치·연결(slot·콜백), 영역별 `SectionErrorBoundary`    | 서버 일(`kakao-server-axios` import)                 |
| feature        | `useSuspenseInfiniteQuery(bookQueries.search(...))`, 저장소 hook 등                    | 화면 상태, URL 상태, 브라우저 저장소 읽기·쓰기                                       | 인스턴스·api 직접 사용                               |

엔드포인트 하나에 api 함수 하나, repository 메서드 하나. **api·repository·queries 는 엔드포인트가 있으면 항상 둔다**(호출·검증·키 관리 지점). 여러 엔드포인트를 묶는 로직은 feature 의 `model/`.

```ts
// entities/book/api/book-api.ts
// 부르는 인스턴스는 환경마다 다르다: 브라우저는 기본값 kakaoAxios(프록시), 서버는 getServerKakaoApi() 를 넘긴다.
export const bookApi = {
  search: (params: BookSearchRequest, http: Api = kakaoAxios) =>
    http.get('/v3/search/book', { params }),
}

// entities/book/repository/book-repository.ts
export const bookRepository = {
  async searchBooks(input: BookSearchParams, http?: Api): Promise<BookSearchResult> {
    const params = bookSearchParamsSchema.parse(input) // 요청 검증
    return bookSearchResultSchema.parse(await bookApi.search(params, http)) // 응답 검증 + 변환
  },
}

// entities/book/queries/book-queries.ts
export const bookQueries = {
  // http 는 서버 렌더에서만 넘긴다. 키는 같아서 서버가 받은 첫 페이지를 브라우저가 이어받는다.
  search: (filter: BookSearchFilter, http?: Api) =>
    infiniteQueryOptions({
      queryKey: bookKeys.search(filter),
      queryFn: ({ pageParam }) =>
        bookRepository.searchBooks({ ...filter, page: pageParam, size: BOOK_PAGE_SIZE }, http),
      initialPageParam: 1,
      getNextPageParam: (lastPage, _pages, lastPageParam) =>
        lastPage.isEnd || lastPageParam >= BOOK_MAX_PAGE ? undefined : lastPageParam + 1,
    }),
}
```

- 응답 변환은 repository 의 zod `transform` 에서 한다(`entities/book/model/book.ts`): snake_case → camelCase, `sale_price` -1 → `salePrice: null`, `id` 는 ISBN(없으면 상세 URL). 화면은 API 모양을 모른다.
- 페이지당 10개(`BOOK_PAGE_SIZE`), API 상한 50페이지(`BOOK_MAX_PAGE`). `is_end` 거나 상한이면 다음 페이지가 없다.

**하지 않는 것**(다른 프로젝트에서 흔한 땜질):

- repository 마다 `try/catch` + `console.error` 로 요청 데이터 로깅 — 로그는 `logError` 가 분류해 한 곳에서 남기고 바디는 남기지 않는다.
- api 반환을 검증 없이 DTO 타입으로 선언(`axios.get<Dto>`) — 타입이 거짓말이 된다. 반환은 `unknown`, 검증은 repository 의 zod.
- 모르는 값을 `console.warn` 후 기본값으로 바꾸기 — 실패를 숨긴다. zod 가 contract 로 던진다.

## 3. 카카오 API — 인스턴스 둘, 키는 서버에만

| 인스턴스 | 파일                                                            | 주소                                                     | 키                                                  |
| -------- | --------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------- |
| 브라우저 | `shared/axios/kakao-axios.ts`(`kakaoAxios`)                     | `/api/kakao`(같은 출처) → 프록시 → 카카오                | 프록시가 붙인다                                     |
| 서버     | `src/shared/axios/kakao-server-axios.ts`(`getServerKakaoApi()`) | `KAKAO_API_BASE_URL` 로 직접(`server-only`, 첫 페이지용) | `getKakaoServerConfig().headers` 를 인스턴스 헤더로 |

- 둘 다 `createAxios` 로 만들어 에러 변환이 같다. 다른 것은 주소와 키를 붙이는 곳뿐이다.
- **왜 프록시가 있나**: 브라우저가 키를 보지 않게 하려고(`NEXT_PUBLIC_` 금지). **왜 서버는 직접 부르나**: 서버는 키를 가지고 있고, 자기 `/api` 를 HTTP 로 다시 부를 이유가 없다(아래).
- `kakaoAxios` 는 baseURL 이 상대 경로라 서버에서 쓸 수 없다. 서버 코드는 `getServerKakaoApi()` 를 `bookQueries.search(filter, http)` 에 넘긴다.
- 서버 인스턴스는 함수로 감싸 env 를 첫 호출 때 읽는다 — 빌드(`next build`) 때는 env 가 없어도 된다.
- 프록시 `src/app/api/kakao/[...path]/route.ts`(GET 만 export, 전달 로직이 이 파일에 다 있다): 같은 파일의 `ALLOWED_PATHS`(`/v3/search/book` 하나)에 있는 경로만 전달하고, `src/shared/axios/kakao-server-axios.ts` 의 `getKakaoServerConfig().headers` 로 `Authorization: KakaoAK <REST API 키>` 를 붙인다. 쿼리 문자열은 그대로 넘긴다.
- 키는 서버 env 에만 있다. 브라우저 번들·브라우저 요청 어디에도 나가지 않고, 카카오에 CORS 를 열 필요도 없다. 인증 헤더는 프록시와 서버 인스턴스 모두 `src/shared/axios/kakao-server-axios.ts` 한 곳에서 만든다.

| 무엇을        | 어디서                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 허용 목록     | `src/app/api/kakao/[...path]/route.ts` 의 `ALLOWED_PATHS` — 목록 밖 경로는 카카오를 부르지 않고 404. GET 외 메서드는 route 가 export 하지 않는다              |
| 인증 헤더     | `src/shared/axios/kakao-server-axios.ts` 의 `getKakaoServerConfig()` **한 곳**(프록시·서버 인스턴스). 첫 호출 때 env 를 검증해 만들고 서버 모듈 안에 캐시한다 |
| 실패          | 시간 초과 504, 연결 실패 502. 카카오 응답(에러 포함)은 상태·바디 그대로 전달                                                                                  |
| 서버 env 검증 | `src/shared/axios/kakao-server-axios.ts`(§9)                                                                                                                  |

테스트: `tests/kakao-proxy.test.ts`(키를 KakaoAK 로 붙이는지, 허용 목록 밖 404, 응답 그대로 전달, 504/502).

**왜 서버는 자기 `/api` 를 부르지 않나.** 서버 컴포넌트가 `https://<host>/api/...` 를 부르면 ① 같은 서버로 HTTP 를 한 번 더 타고, ② host 를 요청 헤더(`host`, `x-forwarded-host`)에서 만들게 되는데 이 값은 위조할 수 있다 — SSRF 다. 그래서 서버는 서버 인스턴스로 카카오를 직접 부른다. lint 가 `x-forwarded-*` 와 직접 `fetch`·`axios` 를 막는다.

### 카카오 경로 추가

프록시는 카카오 전용이다. 새 카카오 엔드포인트는 `src/app/api/kakao/[...path]/route.ts` 의 `ALLOWED_PATHS` 에 경로를 넣고 entity 의 api·repository·queries 를 만든다(§10, `.claude/skills/new-entity`). 카카오가 아닌 외부 API 가 생기면 프록시·env 구조를 어떻게 넓힐지 먼저 사람과 정한다.

## 4. 응답 처리

카카오 Open API 는 성공 바디에 래퍼가 없다. 성공이면 바디를 그대로 돌려주고, 에러 바디만 응답 인터셉터(`createAxios`)가 `AppError` 로 바꾼다.

```json
// 2xx
{ "meta": { "total_count": 0, "pageable_count": 0, "is_end": true }, "documents": [] }
// 4xx/5xx
{ "errorType": "MissingParameter", "message": "..." }
```

| 상황                        | 어디서                    | 던지는 것 → `classifyError`                                       |
| --------------------------- | ------------------------- | ----------------------------------------------------------------- |
| 2xx                         | `createAxios`             | (성공) 바디 그대로 돌려줌                                         |
| 바디가 스키마와 다름        | repository `schema.parse` | `ZodError` → contract                                             |
| 4xx/5xx                     | 응답 에러 인터셉터        | `AppError` — kind 는 상태 코드로, `errorType` 은 `code` 로 싣는다 |
| 프록시 504/502(`{message}`) | 응답 에러 인터셉터        | `AppError` — 상태 코드로 timeout / server(code 없음)              |
| 시간 초과                   | axios                     | `AxiosError`(`ECONNABORTED`/`ETIMEDOUT`) → timeout                |
| 연결 실패                   | axios                     | `AxiosError`(response 없음) → network                             |

- 계약 위반을 로그에 남길 때 값은 남기지 않고 **틀린 경로만** 남긴다(`shared/log` 의 `logError` 가 ZodError 를 보고 `contractPaths` 필드로).
- 스키마는 API 문서와 실제 응답을 함께 확인해 정한다. 빈 값(출간일 없음 `""`, 할인 없음 `-1`)은 스키마·transform 에서 정규화하고 화면에서 다시 방어하지 않는다.

## 5. 화면의 데이터 패턴: 첫 페이지는 서버, 이후는 브라우저

**`app/page.tsx`(async 서버 컴포넌트)가 URL 을 읽고 첫 페이지(`?page` 만큼)를 서버 인스턴스로 prefetch → 성공하면 `HydrationBoundary` 안에서 view 를 그린다(클라이언트 컴포넌트지만 서버에서도 렌더되어 결과가 HTML 에 들어간다) → 브라우저는 같은 키로 이어받고 다음 페이지·새 검색은 프록시로 받는다. 서버가 실패하면 던져 `app/error.tsx` 가 받는다.**
이유: 새로고침·공유 링크에서 결과가 HTML 에 바로 들어 있다(빈 화면 → 스켈레톤 → 결과를 거치지 않는다). 찜 목록은 브라우저 저장소에만 있어 서버가 그릴 데이터가 없으므로 `BrowseWishlistClientOnly` 로 브라우저에서 처음 그린다.

```tsx
// app/page.tsx — async 서버 컴포넌트(서버 쪽 조립은 여기 한 곳)
export default async function BookSearchPage({ searchParams }: PageProps<'/'>) {
  const params = await parseBookSearchParams(searchParams) // useBookSearch 와 같은 parser
  const filter = toBookSearchFilter(params)
  const queryClient = getQueryClient() // 요청마다 하나
  if (filter) {
    // 실패하면 던진다 → app/error.tsx
    await queryClient.fetchInfiniteQuery({
      ...bookQueries.search(filter, getServerKakaoApi()),
      pages: params.page ?? 1,
    })
  }
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <BookSearchView />
    </HydrationBoundary>
  )
}

// views/book-search/BookSearchView.tsx — 'use client', features 를 조립한다
const { filter, setLoadedPages } = useBookSearch()
<SearchBooks />
<SectionErrorBoundary title="검색 결과를 불러오지 못했습니다">
  <BrowseSearchResults
    filter={filter}
    onLoadedPagesChange={setLoadedPages}
    renderAction={(book) => <WishlistToggle book={book} />} // 다른 feature 는 view 가 slot 으로
  />
</SectionErrorBoundary>

// features/browse-search-results/BrowseSearchResults.tsx — 'use client'
const deferredFilter = useDeferredValue(filter)
// 검색 전이면 빈 상태, 검색 후면:
<Suspense fallback={<Skeleton ... />}>
  {/* key 는 에러 경계에만. Suspense 까지 새로 만들면 지연 렌더 중에도 스켈레톤이 바로 보인다 */}
  <SectionErrorBoundary key={JSON.stringify(deferredFilter)} ...>
    <SearchResultList filter={deferredFilter} ... /> {/* useSuspenseInfiniteQuery */}
  </SectionErrorBoundary>
</Suspense>
```

| 부분            | 규칙                                                                                                                     | 이유                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| QueryClient     | `shared/query` 의 `getQueryClient()` — 서버 렌더는 요청마다 하나, 브라우저는 탭마다 하나                                 | 요청 간 캐시가 섞이지 않고, Suspense 가 첫 렌더를 버려도 캐시를 잃지 않는다            |
| 서버 첫 페이지  | `app/page.tsx` 가 `parseBookSearchParams`·`toBookSearchFilter` 로 URL 을 읽고 `fetchInfiniteQuery` → `HydrationBoundary` | 새로고침·공유 링크에서 결과가 HTML 에 바로 있다. 키가 같아 브라우저가 다시 받지 않는다 |
| 서버 실패       | `fetchInfiniteQuery` 가 던져 `app/error.tsx`                                                                             | 폴백 분기 없이 에러 경계 하나로                                                        |
| 브라우저 저장소 | 찜 목록은 `BrowseWishlistClientOnly`(`ssr: false` + `loading` 스켈레톤)                                                  | 서버가 빈 상태를 그렸다가 바뀌는 깜빡임이 없다                                         |
| URL 읽기        | parser 는 `bookSearchParsers` 하나. 서버는 `createLoader`(`parseBookSearchParams`), 클라이언트는 `useQueryStates`        | 서버와 브라우저가 같은 검색 조건·같은 쿼리 키를 만든다                                 |
| 섹션            | 데이터 영역마다 `SectionErrorBoundary` > `Suspense(스켈레톤)`                                                            | 영역별로 따로 실패한다                                                                 |
| content         | `useSuspenseInfiniteQuery`(또는 `useSuspenseQuery`)로 읽기만. `useQuery`·`useInfiniteQuery` 는 lint 가 막는다            | 로딩·에러는 Suspense 와 경계가 맡는다                                                  |
| 키가 바뀔 때    | 검색 조건이 바뀌면 `useDeferredValue` 로 새 결과가 올 때까지 이전 결과를 유지. Suspense 는 검색이 바뀌어도 그대로 둔다   | 검색마다 스켈레톤이 깜빡이지 않는다                                                    |
| 경계 초기화     | 결과 영역의 `SectionErrorBoundary`(Suspense 안쪽)는 `key` 에 검색 조건을 넣는다                                          | 실패 뒤 다른 검색을 하면 실패 화면이 남지 않는다                                       |

**실패 처리 — 그 영역의 에러 경계가 받는다.** `useSuspenseInfiniteQuery` 가 던지면 그 영역의 `SectionErrorBoundary` 만 실패 화면이 된다(헤더·검색창은 그대로). "다시 시도"는 쿼리 에러를 지우고 다시 받는다(docs/errors-and-logging.md §3). 다음 페이지 요청이 실패하면 경계로 던지지 않고(이미 받은 결과는 그대로) 목록 아래에 스크롤 트리거 대신 "다음 검색 결과를 불러오지 못했습니다" + "다시 시도"(`fetchNextPage`) 버튼을 보인다(`SearchResultList` 의 `isFetchNextPageError`). 자동으로 다시 부르지 않는다.

**금지**

- 서버에서 `kakaoAxios`(프록시 경유)로 부르기 — 런타임 에러로 멈춘다. 서버는 `getServerKakaoApi()` 를 넘긴다.
- 서버 실패를 삼키고 브라우저 폴백을 따로 만들기 — 던져서 에러 경계가 받는다.
- `useIsClient`·`useIsMounted`·`useCanRenderQuery` 같은 "클라이언트에서만 그리기" 게이트 — `next/dynamic` `ssr: false` 를 쓴다(lint).
- `useQuery` + `isLoading` 분기, content 에서 `useEffect` 로 다시 받기.

`.claude/skills/new-screen` 이 이 순서를 따른다.

## 6. 쿼리 키와 캐시

```ts
const bookKeys = {
  all: ['book'] as const,
  searches: () => [...bookKeys.all, 'search'] as const,
  search: (filter: BookSearchFilter) => [...bookKeys.searches(), filter] as const,
}
```

- 키는 entity 에만 정의한다. feature 가 키 배열을 직접 쓰면 무효화 범위가 어긋난다.
- 키에는 페이지를 넣지 않는다(`BookSearchFilter` = `query`·`target`). 페이지는 무한 쿼리가 `pages` 로 이어 붙인다.
- 기본값(`shared/query/query-client.ts`): `staleTime` 60초, 창 포커스 때 다시 받지 않음, `retryable` 실패만 1회 재시도. 같은 검색으로 돌아오면(뒤로 가기) 60초 안에는 다시 받지 않는다.

## 7. 브라우저 저장소 (찜 목록·검색 기록·마지막 검색)

| 상태             | 파일                                            | 키                                       | 규칙                                                     |
| ---------------- | ----------------------------------------------- | ---------------------------------------- | -------------------------------------------------------- |
| 찜 목록          | `entities/book/model/wishlist.ts`               | `cdri-books:wishlist`                    | 찜한 시점의 `Book` 을 그대로 저장, 최근 것이 앞          |
| 검색 기록        | `features/search-books/model/search-history.ts` | `cdri-books:search-history`              | 최대 8개, 중복 없이 최근 것이 앞                         |
| 마지막 검색 주소 | `features/search-books/model/last-search.ts`    | `cdri-books:last-search`(sessionStorage) | 헤더 "도서 검색" 링크. 같은 탭에서는 새로고침해도 남는다 |

- 저장소는 `shared/lib/storage-store.ts` 의 `createStorageStore({ key, schema, fallback, area })` 하나로 만든다(`area`: 기본 `'local'`, 탭 안에서만 쓸 값은 `'session'`). 읽을 때 zod 로 검증하고, 스키마와 다르면(이전 버전·손상) 버리고 `fallback` 으로 시작한다(키만 warn 로그).
- 컴포넌트는 `shared/hooks/use-storage-store.ts` 의 `useStorageStore(store)`(`useSyncExternalStore`)로 구독한다. 다른 탭에서 바꾼 값도 `storage` 이벤트로 따라간다.
- 서버 렌더와 hydrate 첫 렌더는 `fallback` 으로 그린다. 저장값에 따라 크게 바뀌는 영역(찜 목록)은 `ssr: false` 로 브라우저에서 처음 그린다(§5).
- 바꾸는 규칙(추가·삭제·토글)은 model 의 순수 함수(`toggleWishlist`, `addSearchHistory`, `removeSearchHistory`)로 두고 단위 테스트한다. container·hook(`WishlistToggle`, `useSearchHistory`)은 `store.set(prev => fn(prev, ...))` 로 부르기만.
- `localStorage` 를 컴포넌트에서 직접 읽고 쓰지 않는다.

## 8. URL 상태

- URL 상태는 **nuqs** 로만 읽고 쓴다. `window.history.pushState/replaceState` 직접 호출, `history.state` 조작은 lint 가 막는다.
- 검색 parser 는 feature 의 `model/` 에 하나만 둔다 — `features/search-books/model/search-params.ts` 의 `bookSearchParsers`(`?q` 검색어, `?target` `title`|`person`|`publisher`, `?page` 이어 받은 페이지 수). 브라우저에서 읽고 쓰는 곳은 `hooks/use-book-search.ts` 하나, 서버는 같은 parser 의 `parseBookSearchParams`.
- 찜 목록 화면의 `?page`(그린 페이지 수)는 검색과 무관해 `BrowseWishlist` 가 `useQueryState('page', parseAsInteger…)` 로 직접 읽고 쓴다.
- 잘못된 값은 parser 에서 정규화한다(공백뿐인 `?q` → `null`, `?target=abc` → `null` = 전체 검색). 화면 코드에서 방어하지 않는다.
- 전체 검색(`target` 없음)과 상세 검색(`target` 있음)은 동시에 걸리지 않는다. 한쪽으로 검색하면 다른 쪽 조건을 지운다.
- 검색은 `history: 'push'` — 뒤로 가기로 이전 검색 결과에 돌아간다. 새로고침·링크 공유에서도 같은 결과를 보인다.
- `?page` 는 이어 받은 페이지 수다(`history: 'replace'`, 쿼리 키에는 들어가지 않는다). 서버는 `fetchInfiniteQuery({ ...bookQueries.search(filter, http), pages })` 로 그만큼 받는다. 새 검색은 `?page` 를 지운다.
- 헤더의 "도서 검색" 메뉴는 마지막 검색 주소(`features/search-books/model/last-search.ts`, 탭 안 모듈 변수)로 간다. 찜 목록에 갔다 돌아와도 검색이 이어진다. 로고는 빈 검색(`/`)으로 간다.

## 9. 환경 변수

| 변수                   | 범위 | 정의                                                                                         |
| ---------------------- | ---- | -------------------------------------------------------------------------------------------- |
| `KAKAO_API_BASE_URL`   | 서버 | 카카오 Open API 주소(프록시·서버 인스턴스가 부름) — `src/shared/axios/kakao-server-axios.ts` |
| `KAKAO_API_TIMEOUT_MS` | 서버 | 카카오 API 타임아웃(기본 5000)                                                               |
| `KAKAO_REST_API_KEY`   | 서버 | REST API 키. 프록시·서버 인스턴스가 `Authorization: KakaoAK <키>` 로 붙인다                  |

- `process.env` 는 `src/shared/axios/kakao-server-axios.ts` 한 곳에서만 읽고 zod 로 검증한다(lint). 틀리면 어떤 키가 틀렸는지 알려 주며 실패한다. 함수 안에서 읽어 빌드 때는 필요 없다.
- 브라우저는 키를 모른다. `NEXT_PUBLIC_` 변수는 쓰지 않는다(비밀이 번들에 들어간다).
- 로컬 값은 `.env`(`cp .env.example .env`). `.env*` 는 git 이 무시하고 `.env.example` 만 추적한다.

## 10. 새 엔드포인트 추가 순서

1. `entities/x/model` 에 요청·응답 zod 스키마·타입(응답 → 도메인 타입 변환은 `transform`)
2. `entities/x/api` 에 호출 함수 — 인스턴스를 인자로 받고 기본값은 브라우저 인스턴스(`shared/axios/<name>-axios`), 반환 unknown
3. `entities/x/repository` 에 메서드 — 요청 `parse` → api → 응답 `parse`(변환 로직은 단위 테스트)
4. `entities/x/queries` 에 키·`xQueries.y(params, http?)`(`queryOptions`/`infiniteQueryOptions`)
5. `src/app/api/kakao/[...path]/route.ts` 의 `ALLOWED_PATHS` 에 경로 추가(목록 밖은 404, GET 만)
6. 화면은 §5 패턴 — 첫 화면에 필요한 데이터는 `app/<route>/page.tsx` 가 서버 인스턴스로 `fetchInfiniteQuery` + `HydrationBoundary`(실패하면 던져 에러 경계), content 는 `useSuspense*Query`

`.claude/skills/new-entity` 가 이 순서를 따른다.

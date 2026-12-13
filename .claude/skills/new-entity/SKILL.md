---
name: new-entity
description: 새 도메인 데이터(카카오 엔드포인트)를 entities 슬라이스로 추가한다. "X 검색 API 붙여줘", "새 도메인 추가" 같은 요청에 사용.
---

# 새 entity 추가

엔드포인트가 있으면 api·repository(호출 + zod 검증)·queries(키·queryOptions)는 **항상** 만든다 — 검증·키 관리 지점이라 생략하지 않는다. 반대로 단순 조회를 감싸는 훅은 만들지 않는다.

예제 `src/entities/book` 을 그대로 따라 한다. 순서를 지킨다 — 검증 없는 데이터가 화면까지 가지 않게.

1. **API 확인**: 엔드포인트 경로·메서드·요청/응답 예시를 API 문서와 실제 응답으로 확인한다. 모르면 추측하지 말고 묻는다. 카카오가 아닌 외부 API 라면 프록시·env 구조를 어떻게 넓힐지 먼저 사람과 정한다(지금 프록시는 카카오 전용).
2. `model/<domain>.ts` — 요청·응답 zod 스키마와 도메인 타입. zod 스키마가 응답 모양의 정본이다(OpenAPI 생성 안 함 — context/decisions.md). 응답 필드 이름을 도메인 이름으로 바꾸는 변환(`is_end` → `isEnd`, `sale_price` → `salePrice`)도 스키마에서. 페이지 크기·상한 같은 상수도 여기(`BOOK_PAGE_SIZE`, `BOOK_MAX_PAGE`).
3. `api/<domain>-api.ts` — `export const bookApi = { search: (params, http: Api = kakaoAxios) => http.get('/v3/search/book', { params }) }`. 브라우저 인스턴스를 직접 import 해 기본값으로, 서버 렌더는 `http` 로 서버 인스턴스를 받는다. URL·메서드·파라미터만, 반환 unknown.
4. `repository/<domain>-repository.ts` — `export const bookRepository = { async searchBooks(input, http?: Api) { const params = bookSearchParamsSchema.parse(input); return bookSearchResultSchema.parse(await bookApi.search(params, http)) } }`. try/catch·console 금지.
5. `queries/<domain>-queries.ts` — `bookKeys`(all → searches → search(filter))와 `bookQueries.search(filter, http?)`. 페이지 목록은 `infiniteQueryOptions`(`initialPageParam`, `getNextPageParam` 에서 마지막 페이지·상한이면 `undefined`). `http` 는 repository 로 넘기기만 하고 쿼리 키에 넣지 않는다 — 서버·브라우저가 같은 키를 쓴다.
6. 브라우저 저장 데이터가 있으면 `model/<name>.ts` 에 `createStorageStore({ key, schema, fallback })` + 순수 함수(예: `wishlistStore`, `toggleWishlist`, `isWishlisted`).
7. `ui/<Name>/<Name>.tsx` — 표시 전용. 상호작용은 slot props 로 받는다(`BookRow` 의 `wishlistSlot`).
8. `index.ts` — 바깥에서 쓸 것만 export(repository·api 는 보통 내보내지 않는다).
9. `src/app/api/kakao/[...path]/route.ts` 의 `ALLOWED_PATHS` 에 경로 추가(목록 밖은 404, GET 만). `tests/kakao-proxy.test.ts` 는 허용 목록 밖 404 를 본다 — 새 경로가 통과하는지 필요하면 케이스를 더한다.
10. 테스트: `model/*.test.ts` — 스키마 변환(실제 응답 모양 픽스처), 저장 정책 순수 함수(`book.test.ts`, `wishlist.test.ts`).
11. e2e 에서 쓰는 경로라면 가짜 카카오 서버 `e2e/fake-kakao.mjs` 에 그 경로의 응답을 더한다(지금은 `/v3/search/book` 만, 나머지는 404).
12. 의존성·구조를 바꿨으면 `context/decisions.md` 에 기록. `npm run verify` 통과 확인.

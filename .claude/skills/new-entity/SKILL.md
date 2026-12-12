---
name: new-entity
description: 새 도메인 데이터(업스트림 엔드포인트)를 entities 슬라이스로 추가한다. "X 목록 API 붙여줘", "새 도메인 추가" 같은 요청에 사용.
---

# 새 entity 추가

엔드포인트가 있으면 repository(호출 + zod 검증)와 queries(키·queryOptions)는 **항상** 만든다 — 검증·키 관리 지점이라 생략하지 않는다. 반대로 단순 조회를 감싸는 훅은 만들지 않는다(docs/architecture.md §6).

예제 `src/entities/todo` 를 그대로 따라 한다. 순서를 지킨다 — 검증 없는 데이터가 화면까지 가지 않게.

1. **API 확인**: 엔드포인트 경로·메서드·요청/응답 예시를 API 문서와 실제 응답으로 확인한다. 모르면 추측하지 말고 묻는다.
2. **도메인 종류·인스턴스**: 공개 API(`shared/axios/main-axios` 등) / 인증 API(`auth-axios` — 브라우저 전용). 새 백엔드 API 라면 먼저 `new-upstream`.
3. `src/entities/<domain>/model/<domain>.ts` — 요청·응답 zod 스키마와 타입. zod 스키마가 응답 모양의 정본이다(OpenAPI 계약 생성 없음 — context/decisions.md). 확인 전 필드는 `.nullish()` 로 느슨하게.
4. `api/<domain>-api.ts` — `export const xApi = { y: (params) => mainAxios.get('/path', { params }) }`. 인스턴스를 직접 import, URL·메서드·파라미터만, 반환 unknown.
5. `repository/<domain>-repository.ts` — `export const xRepository = { async getY(input) { const params = paramsSchema.parse(input); return ySchema.parse(await xApi.y(params)) } }`. try/catch·console 금지.
6. `queries/<domain>-queries.ts` — `xKeys`(all → lists → list(filter) …)와 `xQueries.y(params)`(queryOptions, 인자에 인스턴스·repository 없음).
7. `index.ts` — 바깥에서 쓸 것만 export.
8. 인증 API 면 `src/server/upstreams.ts` 의 그 업스트림 `routes` 에 추가.
9. 테스트: 순수 로직이 있으면 `model/*.test.ts`. 픽스처는 실제 응답 모양으로.
10. `scripts/mock-api.mjs` 를 쓰는 동안은 같은 엔드포인트를 mock 에도 추가(공개 API 면 CORS 경로에도).
11. `pnpm verify` 통과 확인.

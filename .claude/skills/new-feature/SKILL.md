---
name: new-feature
description: 사용자 행동 하나(토글, 필터, 폼 제출)를 features 슬라이스로 추가한다. "X 버튼 기능", "필터 추가", "저장 기능" 같은 요청에 사용.
---

# 새 feature 추가

예제: `src/features/toggle-todo`(mutation), `src/features/filter-todos`(URL 상태).

0. **feature 가 필요한가?** 흐름 로직(낙관적 업데이트·롤백, 중복 실행 방지, 여러 쿼리 조합, 정책 판단)이나 사용자 행동 UI 가 있을 때만 만든다. 단순 조회라면 feature·훅을 만들지 말고 widget/content 에서 `useSuspenseQuery(xQueries.y(...))` 를 바로 쓴다(docs/architecture.md §6).
1. 이름은 동사-명사 kebab-case(`archive-todo`). 이미 비슷한 feature 가 있으면 새로 만들지 말고 그것을 고친다.
2. 필요한 entity 가 없으면 먼저 `new-entity`.
3. **변경(mutation)**: `hooks/use-<verb>-<noun>.ts`
   - `mutationFn` 은 entity 의 `xRepository` 메서드(axios 인스턴스·api 를 직접 쓰지 않는다).
   - `onMutate`: `cancelQueries` → 바꿀 항목의 이전 값 읽기 → 그 항목만 `setQueriesData`. 이전 값을 context 로 반환.
   - `onError`: context 로 그 항목만 되돌린다. 토스트·로그는 쓰지 않는다(MutationCache 가 한다).
   - `onSettled`: `invalidateQueries({ queryKey: xKeys.all })`.
4. **URL 상태**: `model/<name>.ts` 에 nuqs parser + `createLoader`, `hooks/use-<name>.ts` 에 `useQueryStates`. 잘못된 값은 parser 에서 null 로.
5. 컴포넌트 — `'use client'`, 접근성 이름(aria-label, role) 포함. 훅(mutation·URL 상태)을 쓰는 진입 컴포넌트는 슬라이스 루트 `<Name>.tsx`(container), props 만 받는 표시 조각은 `ui/<Name>/<Name>.tsx`(docs/architecture.md §7).
6. `index.ts` 로 공개. 다른 feature 와 조합은 widget 에서.
7. 순수 로직은 단위 테스트, 흐름은 `e2e/` 에 시나리오 추가(실패·롤백 포함).
8. `pnpm verify && pnpm e2e`.

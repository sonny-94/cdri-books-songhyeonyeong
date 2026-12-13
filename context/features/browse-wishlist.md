# 찜 목록 (browse-wishlist)

- 상태: 완료
- 근거: `context/product.md` §내가 찜한 책

## 배경

`/wishlist` 에서 찜한 책을 찜한 시점의 데이터 그대로 보인다. 데이터는 localStorage 에만 있다.

## 수용 기준

- [x] AC-1: 찜한 책 건수와 목록을 10개씩 이어 그린다. 비었으면 "찜한 책이 없습니다.".
- [x] AC-2: 그린 페이지 수를 `?page` 에 남겨(`replace`) 새로고침해도 같은 만큼 그리고 보던 줄로 돌아간다.
- [x] AC-3: 하트를 다시 누르면 목록에서 빠진다.
- [x] AC-4: 서버가 빈 목록을 그렸다가 바뀌는 깜빡임이 없다(서버 렌더 건너뜀).

## 설계

- `app/wishlist/page.tsx`(동기, `metadata`) → `WishlistView` → `BrowseWishlistClientOnly`(`next/dynamic` `ssr:false`, `Skeleton`) → container `BrowseWishlist.tsx`.
- `useStorageStore(wishlistStore)` + nuqs `useQueryState('page')`, `VirtualList` + `InfiniteScrollTrigger`, `BookRow`. 카카오를 부르지 않는다.
- 찜 버튼은 view 가 `renderAction` slot 으로 넘긴다(`toggle-wishlist`).

## 검증

- 단위: `shared/lib/storage-store.test.ts`.
- e2e: `wishlist.spec.ts`(찜 → 찜 목록에 보임 → 새로고침 후 유지 → 해제하면 빈 상태).

# 찜하기 (toggle-wishlist)

- 상태: 완료
- 근거: `context/product.md` §내가 찜한 책

## 배경

검색 결과·찜 목록의 각 책에서 하트로 찜하거나 해제한다.

## 수용 기준

- [x] AC-1: 하트를 누르면 찜/해제가 바뀐다(`aria-pressed`, 이름 "<제목> 찜하기"/"<제목> 찜 해제").
- [x] AC-2: 찜한 **시점의** 책 데이터를 저장한다(같은 id 의 새 데이터로 덮어쓰지 않음). 최근에 찜한 책이 앞.
- [x] AC-3: localStorage(`cdri-books:wishlist`)라 브라우저를 다시 열어도 유지된다.

## 설계

- container `WishlistToggle.tsx`(`useStorageStore(wishlistStore)`, `wishlistStore.set((prev) => toggleWishlist(prev, book))`) → ui `HeartButton`.
- 저장소·정책은 entity: `entities/book/model/wishlist.ts`(`wishlistStore`, `isWishlisted`, `toggleWishlist`).
- 다른 feature 가 import 하지 않는다. view 가 `renderAction={(book) => <WishlistToggle book={book} />}` 로 넣고, `BookRow` 가 `wishlistSlot` 으로 펼친 표지 위에 그린다.

## 검증

- 단위: `entities/book/model/wishlist.test.ts`.
- e2e: `wishlist.spec.ts`.

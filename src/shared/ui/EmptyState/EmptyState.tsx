import Image from 'next/image'

/** 목록이 비었을 때(검색 결과 없음, 찜한 책 없음). 피그마의 책 아이콘(icon_book) + 안내 문구. */
export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-6 pt-21 pb-30">
      <Image src="/icon-book.png" alt="" width={80} height={80} />
      <p className="typo-caption text-fg-secondary">{message}</p>
    </div>
  )
}

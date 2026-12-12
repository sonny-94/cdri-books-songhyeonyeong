/** 목록이 비었을 때(검색 결과 없음, 찜한 책 없음). 피그마의 책 일러스트 + 안내 문구. */
export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-6 py-30">
      <svg viewBox="0 0 80 80" width={80} height={80} aria-hidden="true">
        <circle cx="40" cy="40" r="40" fill="#7fb8c2" />
        <path d="M24 27a4 4 0 0 1 4-4h26v32H28a4 4 0 0 0-4 4V27Z" fill="#f6c34a" />
        <path d="M24 59a4 4 0 0 1 4-4h26v4H28a2 2 0 0 0 0 2h26v2H28a4 4 0 0 1-4-4Z" fill="#fff" />
        <path d="M30 23h3v32h-3z" fill="#e5a92d" />
        <path d="M24 27a4 4 0 0 1 4-4v36a4 4 0 0 0-4 0V27Z" fill="#3a3f47" opacity=".25" />
      </svg>
      <p className="typo-caption text-fg-secondary">{message}</p>
    </div>
  )
}

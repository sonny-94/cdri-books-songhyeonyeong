/** "도서 검색 결과 총 21건" 같은 목록 머리글. 개수만 primary 색으로 강조한다. */
export function ResultCount({ label, count }: { label: string; count: number }) {
  return (
    <p className="typo-caption text-fg-primary flex gap-4">
      <span>{label}</span>
      <span>
        총 <span className="text-primary">{count.toLocaleString('ko-KR')}</span>건
      </span>
    </p>
  )
}

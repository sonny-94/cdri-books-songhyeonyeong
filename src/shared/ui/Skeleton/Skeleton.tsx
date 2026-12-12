/** 영역 스켈레톤. 데이터를 받는 동안(Suspense·ClientOnly 로딩) 그 자리에 먼저 그려진다. */
export function Skeleton({ label, lines = 1 }: { label: string; lines?: number }) {
  return (
    <div role="status" aria-label={label} className="flex animate-pulse flex-col gap-1">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="border-divider bg-light-gray h-25 border-b" />
      ))}
    </div>
  )
}

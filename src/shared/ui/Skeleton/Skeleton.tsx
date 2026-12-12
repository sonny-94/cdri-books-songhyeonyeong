/** 섹션 스켈레톤. 스트리밍 중 그 섹션 자리에 먼저 그려진다. */
export function Skeleton({ label, lines = 1 }: { label: string; lines?: number }) {
  return (
    <div role="status" aria-label={label} className="flex animate-pulse flex-col gap-2">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-5 rounded bg-neutral-200" />
      ))}
    </div>
  )
}

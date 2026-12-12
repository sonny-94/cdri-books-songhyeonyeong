'use client'

import { useEffect, useRef } from 'react'

type Props = {
  /** 목록 끝이 화면에 들어오면 부른다 */
  onReach: () => void
  /** 더 불러올 것이 없거나 불러오는 중이면 true — 관찰하지 않는다 */
  disabled: boolean
  /** 불러오는 중 안내(스크린 리더에도 읽힌다) */
  loadingLabel?: string
  loading?: boolean
}

/**
 * 무한 스크롤의 끝 표시. 목록 아래에 두면 화면 하단 200px 앞에서 onReach 를 부른다.
 * 스크롤 이벤트 대신 IntersectionObserver 를 써서 스크롤마다 레이아웃을 계산하지 않는다.
 */
export function InfiniteScrollTrigger({ onReach, disabled, loading, loadingLabel }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const onReachRef = useRef(onReach)

  useEffect(() => {
    onReachRef.current = onReach
  }, [onReach])

  useEffect(() => {
    const target = ref.current
    if (!target || disabled) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onReachRef.current()
      },
      { rootMargin: '0px 0px 200px 0px' },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [disabled])

  return (
    <div ref={ref} className="typo-body2 text-fg-subtitle flex h-16 items-center justify-center">
      {loading ? <span role="status">{loadingLabel ?? '불러오는 중'}</span> : null}
    </div>
  )
}

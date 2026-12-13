'use client'

import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'

type Props<T> = {
  items: readonly T[]
  getKey: (item: T) => string
  renderItem: (item: T) => ReactNode
  /** 한 줄의 예상 높이(px). 실제 높이는 그린 뒤 재서 고친다(펼침처럼 높이가 바뀌어도 따라간다) */
  estimateSize: number
}

/**
 * 창 스크롤을 쓰는 가상 목록(@tanstack/react-virtual). 화면 근처의 줄만 DOM 에 두고, 목록 높이는 전체만큼 잡는다.
 * - 서버 렌더와 hydrate 첫 렌더가 같도록 스크롤 0·창 높이 1080 으로 시작하고, 마운트 뒤 실제 스크롤·창 크기를 따른다.
 * - 목록이 페이지 위쪽에서 떨어진 거리(scrollMargin)는 그린 뒤 잰다.
 * - 새로고침하면 보던 줄로 돌아간다(목록까지 내려가 있었을 때만). 떠날 때(pagehide) 화면 맨 위 줄 번호를 주소별로 sessionStorage 에 두고, 다시 그릴 때
 *   그 줄로 스크롤한다. 브라우저 기본 복원은 쓰지 않는다 — 가상 목록이 마운트하며 스크롤을 다시 잡아 기본 복원이 취소되고,
 *   줄 높이가 예상과 다르면(펼침·좁은 화면) 픽셀 위치로는 다른 줄에 닿는다.
 */
export function VirtualList<T>({ items, getKey, renderItem, estimateSize }: Props<T>) {
  const listRef = useRef<HTMLUListElement>(null)
  const [scrollMargin, setScrollMargin] = useState(0)
  const restored = useRef(false)

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => setScrollMargin(list.getBoundingClientRect().top + window.scrollY)
    measure()
    addEventListener('resize', measure)
    return () => removeEventListener('resize', measure)
  }, [])

  // count 가 items.length 라 index 는 항상 범위 안이다
  const itemAt = (index: number) => items[index] as T

  const virtualizer = useWindowVirtualizer({
    count: items.length,
    estimateSize: () => estimateSize,
    getItemKey: (index) => getKey(itemAt(index)),
    overscan: 5,
    scrollMargin,
    initialOffset: 0,
    initialRect: { width: 0, height: 1080 },
  })

  // scrollMargin 을 잰 뒤(0 이 아니게 된 뒤) 한 번 복원한다 — 그 전에는 줄 위치 계산이 목록 시작점을 모른다
  useEffect(() => {
    if (restored.current || scrollMargin === 0) return
    restored.current = true
    const saved = sessionStorage.getItem(scrollKey())
    if (saved !== null) virtualizer.scrollToIndex(Number(saved), { align: 'start' })
  }, [scrollMargin, virtualizer])

  useEffect(() => {
    // 목록이 아직 화면 맨 위에 닿지 않았으면(검색창·제목이 보이는 상태) 저장하지 않는다 — 새로고침하면 페이지 맨 위에서 시작한다
    const save = () => {
      const top =
        window.scrollY > virtualizer.options.scrollMargin
          ? virtualizer.getVirtualItemForOffset(window.scrollY)
          : undefined
      if (top) sessionStorage.setItem(scrollKey(), String(top.index))
      else sessionStorage.removeItem(scrollKey())
    }
    addEventListener('pagehide', save)
    return () => removeEventListener('pagehide', save)
  }, [virtualizer])

  return (
    <ul ref={listRef} className="relative" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((row) => (
        <li
          key={row.key}
          ref={virtualizer.measureElement}
          data-index={row.index}
          aria-setsize={items.length}
          aria-posinset={row.index + 1}
          className="absolute inset-x-0 top-0"
          style={{ transform: `translateY(${row.start - scrollMargin}px)` }}
        >
          {renderItem(itemAt(row.index))}
        </li>
      ))}
    </ul>
  )
}

/** 스크롤 위치를 기억하는 키. 주소(검색어·페이지 수 포함)마다 따로 */
const scrollKey = () => `scroll:${location.pathname}${location.search}`

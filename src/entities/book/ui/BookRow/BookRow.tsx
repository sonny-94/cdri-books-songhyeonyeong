'use client'

import * as Collapsible from '@radix-ui/react-collapsible'
import { type ReactNode, useState } from 'react'

import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

import type { Book } from '../../model/book'
import { BookThumbnail } from '../BookThumbnail/BookThumbnail'

type Props = {
  book: Book
  /** 펼친 표지 오른쪽 위에 얹을 찜 버튼(feature 가 채운다). entity ui 는 상호작용을 모른다. */
  wishlistSlot?: ReactNode
}

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`

/**
 * 검색 결과·찜 목록의 한 줄(피그마 결과 리스트).
 * 접힌 상태: 썸네일·제목·저자·가격·구매하기·상세보기. 상세보기를 누르면 같은 자리에서 펼쳐진다
 * (Radix Collapsible — aria-expanded·aria-controls 연결을 맡긴다. 줄마다 따로 열린다).
 * 펼친 상태: 큰 표지·책 소개·원가/할인가(할인가가 없으면 원가만)·구매하기.
 * 구매하기는 카카오(다음) 책 상세 페이지를 새 탭으로 연다.
 */
export function BookRow({ book, wishlistSlot }: Props) {
  const [expanded, setExpanded] = useState(false)
  const authors = book.authors.join(', ')
  const price = book.salePrice ?? book.price

  const purchaseLink = (className?: string) => (
    <Button asChild variant="primary" size="lg" className={className}>
      <a href={book.url} target="_blank" rel="noopener noreferrer">
        구매하기
      </a>
    </Button>
  )

  const toggle = (
    <Collapsible.Trigger asChild>
      <Button variant="secondary" size="lg">
        상세보기
        <Icon
          name="chevron-down"
          size={24}
          className={cn('text-ui-gray transition-transform', expanded && 'rotate-180')}
        />
      </Button>
    </Collapsible.Trigger>
  )

  return (
    <Collapsible.Root open={expanded} onOpenChange={setExpanded} asChild>
      <article className="border-divider border-b">
        {expanded ? null : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 md:h-25 md:flex-nowrap md:gap-0 md:py-0 md:pl-12">
            <BookThumbnail book={book} width={48} height={68} />
            <h3 className="flex min-w-0 flex-1 flex-col gap-1 md:ml-8 md:flex-row md:items-center md:gap-4 lg:ml-12">
              <span className="typo-title3 text-fg-primary truncate">{book.title}</span>
              <span className="typo-body2 text-fg-secondary truncate">{authors}</span>
            </h3>
            <p className="typo-title3 text-fg-primary shrink-0 md:mx-6 lg:mx-14">{won(price)}</p>
            <div className="flex w-full shrink-0 justify-end gap-2 md:w-auto">
              {purchaseLink()}
              {toggle}
            </div>
          </div>
        )}
        {/* 접힌 줄(h-25)에서 펼쳐지고, 닫힐 때는 접힌 줄이 먼저 돌아와 남은 높이만 줄어든다 — 전체 높이가 끊기지 않는다 */}
        <Collapsible.Content className="motion-safe:data-[state=closed]:animate-expand-close motion-safe:data-[state=open]:animate-expand-open overflow-hidden [--collapsed-height:--spacing(25)]">
          <div className="flex flex-col gap-6 px-4 pt-6.25 pb-9.75 lg:flex-row lg:gap-0 lg:pl-13.5">
            <BookThumbnail book={book} width={210} height={280} overlay={wishlistSlot} />
            <div className="flex min-w-0 flex-1 flex-col gap-6 lg:mt-6 lg:ml-8">
              <h3 className="flex items-center gap-4">
                <span className="typo-title3 text-fg-primary">{book.title}</span>
                <span className="typo-body2 text-fg-subtitle">{authors}</span>
              </h3>
              <section className="flex flex-col gap-4.5">
                <h4 className="typo-body2-bold text-fg-primary">책 소개</h4>
                <p className="text-small text-fg-primary leading-4 font-medium whitespace-pre-line">
                  {book.contents || '책 소개가 없습니다.'}
                </p>
              </section>
            </div>
            <div className="flex shrink-0 flex-col items-end justify-between gap-6 lg:ml-12 lg:pt-0.5">
              {toggle}
              <div className="flex w-full flex-col items-end gap-8 lg:w-auto">
                <dl className="grid grid-cols-[auto_auto] items-center justify-end gap-x-2 gap-y-4">
                  <dt className="typo-small text-fg-subtitle">원가</dt>
                  <dd
                    className={cn(
                      'text-title3 text-fg-primary leading-[18px]',
                      book.salePrice === null ? 'font-bold' : 'font-light line-through',
                    )}
                  >
                    {won(book.price)}
                  </dd>
                  {book.salePrice === null ? null : (
                    <>
                      <dt className="typo-small text-fg-subtitle">할인가</dt>
                      <dd className="typo-title3 text-fg-primary">{won(book.salePrice)}</dd>
                    </>
                  )}
                </dl>
                {purchaseLink('w-full lg:w-[240px]')}
              </div>
            </div>
          </div>
        </Collapsible.Content>
      </article>
    </Collapsible.Root>
  )
}

import Image from 'next/image'
import type { ReactNode } from 'react'

import type { Book } from '../../model/book'

type Props = {
  book: Book
  width: number
  height: number
  /** 표지 오른쪽 위에 얹을 요소(찜 버튼) */
  overlay?: ReactNode
}

/** 책 표지. 썸네일이 없는 책은 회색 칸으로 자리를 지킨다(목록 줄 높이가 흔들리지 않게). */
export function BookThumbnail({ book, width, height, overlay }: Props) {
  return (
    <div className="relative shrink-0" style={{ width, height }}>
      {book.thumbnail ? (
        <Image
          src={book.thumbnail}
          alt={`${book.title} 표지`}
          width={width}
          height={height}
          sizes={`${width}px`}
          className="size-full object-cover"
        />
      ) : (
        <div className="typo-small bg-light-gray text-fg-subtitle flex size-full items-center justify-center">
          표지 없음
        </div>
      )}
      {overlay ? <div className="absolute top-2 right-2">{overlay}</div> : null}
    </div>
  )
}

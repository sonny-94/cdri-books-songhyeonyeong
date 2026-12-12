import { describe, expect, it } from 'vitest'

import { bookSearchResultSchema } from './book'

// 실제 응답(GET /v3/search/book) 모양
const document = {
  authors: ['무라카미 하루키'],
  contents: '책 소개',
  datetime: '2013-07-01T00:00:00.000+09:00',
  isbn: '8937462788 9788937462788',
  price: 14800,
  publisher: '민음사',
  sale_price: 13320,
  status: '정상판매',
  thumbnail: 'https://search1.kakaocdn.net/thumb/x.jpg',
  title: '노르웨이의 숲',
  translators: ['양억관'],
  url: 'https://search.daum.net/search?w=bookpage&bookId=1',
}

const parse = (documents: unknown[]) =>
  bookSearchResultSchema.parse({
    meta: { total_count: 21, pageable_count: 21, is_end: false },
    documents,
  })

describe('bookSearchResultSchema', () => {
  it('응답을 화면용 모양으로 바꾼다', () => {
    const result = parse([document])
    expect(result).toMatchObject({ totalCount: 21, pageableCount: 21, isEnd: false })
    expect(result.books[0]).toMatchObject({
      id: '8937462788 9788937462788',
      title: '노르웨이의 숲',
      salePrice: 13320,
    })
  })

  it('할인가 -1 은 null, ISBN 이 없으면 URL 을 id 로', () => {
    const [book] = parse([{ ...document, sale_price: -1, isbn: '' }]).books
    expect(book?.salePrice).toBeNull()
    expect(book?.id).toBe(document.url)
  })

  it('응답 모양이 다르면 실패한다', () => {
    expect(() => parse([{ ...document, price: '14800' }])).toThrow()
  })
})

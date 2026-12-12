import { describe, expect, it } from 'vitest'

import type { Book } from './book'
import { isWishlisted, toggleWishlist } from './wishlist'

const book = (id: string): Book => ({
  id,
  title: id,
  contents: '',
  url: '',
  isbn: id,
  datetime: '',
  authors: [],
  publisher: '',
  translators: [],
  price: 1000,
  salePrice: null,
  thumbnail: '',
  status: '',
})

describe('toggleWishlist', () => {
  it('없으면 맨 앞에 넣는다', () => {
    expect(toggleWishlist([book('a')], book('b')).map((b) => b.id)).toEqual(['b', 'a'])
  })

  it('있으면 뺀다', () => {
    expect(toggleWishlist([book('a'), book('b')], book('a')).map((b) => b.id)).toEqual(['b'])
  })

  it('찜한 시점의 데이터를 보관한다(같은 id 의 다른 데이터로 덮어쓰지 않는다)', () => {
    const saved = toggleWishlist([], { ...book('a'), price: 1000 })
    expect(isWishlisted(saved, 'a')).toBe(true)
    expect(saved[0]?.price).toBe(1000)
  })
})

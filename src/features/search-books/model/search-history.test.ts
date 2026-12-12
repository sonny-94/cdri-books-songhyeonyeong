import { describe, expect, it } from 'vitest'

import { addSearchHistory, removeSearchHistory, SEARCH_HISTORY_LIMIT } from './search-history'

describe('addSearchHistory', () => {
  it('최근 검색어를 맨 앞에 넣는다', () => {
    expect(addSearchHistory(['a'], 'b')).toEqual(['b', 'a'])
  })

  it('이미 있는 검색어는 중복 없이 맨 앞으로 옮긴다', () => {
    expect(addSearchHistory(['a', 'b', 'c'], 'c')).toEqual(['c', 'a', 'b'])
  })

  it(`${SEARCH_HISTORY_LIMIT}개를 넘으면 가장 오래된 것을 지운다`, () => {
    const full = ['8', '7', '6', '5', '4', '3', '2', '1']
    expect(addSearchHistory(full, '9')).toEqual(['9', '8', '7', '6', '5', '4', '3', '2'])
  })

  it('앞뒤 공백은 지우고, 빈 검색어는 넣지 않는다', () => {
    expect(addSearchHistory(['a'], '  b ')).toEqual(['b', 'a'])
    expect(addSearchHistory(['a'], '   ')).toEqual(['a'])
  })
})

describe('removeSearchHistory', () => {
  it('그 검색어만 지운다', () => {
    expect(removeSearchHistory(['a', 'b', 'c'], 'b')).toEqual(['a', 'c'])
  })
})

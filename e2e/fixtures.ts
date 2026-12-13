import { expect, type Page, test as base } from '@playwright/test'

/**
 * - kakaoRequests: 브라우저가 프록시(/api/kakao/v3/search/book)로 보낸 요청의 쿼리 문자열(서버 렌더 요청은 포함하지 않는다)
 * - 콘솔 에러(hydration 불일치 포함)가 하나라도 나면 테스트가 실패한다
 * 카카오 응답은 가짜 서버(e2e/fake-kakao.mjs)가 준다 — 검색어마다 `<검색어> 1` ~ `<검색어> 25`.
 */
export const test = base.extend<{ kakaoRequests: URLSearchParams[] }>({
  kakaoRequests: async ({ page }, provide) => {
    const requests: URLSearchParams[] = []
    const errors: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname.startsWith('/api/kakao/')) requests.push(url.searchParams)
    })
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await provide(requests)
    expect(errors).toEqual([])
  },
})

export { expect }

/** 검색창에 입력하고 Enter */
export async function searchBooks(page: Page, keyword: string) {
  const input = page.getByRole('combobox', { name: '검색어' })
  await input.fill(keyword)
  await input.press('Enter')
}

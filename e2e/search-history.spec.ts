import { expect, searchBooks, test } from './fixtures'

test('검색 기록은 최근 8개만 최신순으로 남고 브라우저를 다시 열어도 유지된다', async ({
  page,
  kakaoRequests,
}) => {
  await page.goto('/')
  const keywords = ['검색1', '검색2', '검색3', '검색4', '검색5', '검색6', '검색7', '검색8', '검색9']
  for (const keyword of keywords) {
    await searchBooks(page, keyword)
    await expect(page.getByText(`${keyword} 1`, { exact: true })).toBeVisible()
  }
  expect(kakaoRequests).toHaveLength(9)

  // 새로 열어도 localStorage 에 남아 있다
  await page.goto('/')
  await page.getByRole('combobox', { name: '검색어' }).click()

  const options = page.getByRole('listbox', { name: '최근 검색어' }).getByRole('option')
  await expect(options).toHaveText(keywords.slice(1).reverse())

  await page.getByRole('button', { name: '검색9 검색 기록 삭제' }).click()
  await expect(options).toHaveCount(7)
})

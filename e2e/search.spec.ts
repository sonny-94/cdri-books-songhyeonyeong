import { expect, searchBooks, test } from './fixtures'

test('검색어를 입력하고 Enter 를 누르면 10권이 보이고, 끝까지 내리면 다음 페이지를 이어 받는다', async ({
  page,
  kakaoRequests,
}) => {
  await page.goto('/')
  await searchBooks(page, '하루키')

  await expect(page).toHaveURL(/\?q=%ED%95%98%EB%A3%A8%ED%82%A4$/)
  await expect(page.getByText('총 25건')).toBeVisible()
  const rows = page.getByRole('listitem').filter({ hasText: '구매하기' })
  await expect(rows.first()).toHaveAttribute('aria-setsize', '10')

  // 가상 목록이라 화면 밖 줄은 DOM 에 없다 — 마지막 책이 보일 때까지 내린다
  const lastBook = page.getByText('하루키 25', { exact: true })
  await expect(async () => {
    await page.mouse.wheel(0, 3000)
    await expect(lastBook).toBeVisible({ timeout: 500 })
  }).toPass()

  await expect(rows.first()).toHaveAttribute('aria-setsize', '25')
  expect(kakaoRequests.map((params) => params.get('page'))).toEqual(['1', '2', '3'])
  await expect(page).toHaveURL(/page=3/)
})

test('검색어를 바꾸면 새 결과가 올 때까지 이전 결과를 그대로 보이고 스켈레톤으로 바뀌지 않는다', async ({
  page,
  kakaoRequests,
}) => {
  await page.goto('/')
  await searchBooks(page, '하루키')
  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()

  // 새 검색 응답을 늦춰, 기다리는 동안 화면에 무엇이 남는지 본다
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/kakao/**', async (route) => {
    await held
    await route.continue()
  })
  await searchBooks(page, '카프카')
  await expect.poll(() => kakaoRequests.at(-1)?.get('query')).toBe('카프카')

  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()
  await expect(page.getByLabel('검색 결과 불러오는 중')).toHaveCount(0)

  release()
  await expect(page.getByText('카프카 1', { exact: true })).toBeVisible()
  await expect(page.getByText('하루키 1', { exact: true })).toHaveCount(0)
})

test('검색어 지우기(X)는 입력한 글자만 비우고 입력창에 포커스를 둔다', async ({ page }) => {
  await page.goto('/')
  await searchBooks(page, '하루키')
  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()

  const input = page.getByRole('combobox', { name: '검색어' })
  const clear = page.getByRole('button', { name: '검색어 지우기' })
  await clear.click()

  await expect(input).toHaveValue('')
  await expect(input).toBeFocused()
  await expect(clear).toHaveCount(0)
  // 검색 결과는 그대로
  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()
})

test('구매하기는 책의 상세 페이지를 새 탭으로 연다', async ({ page, kakaoRequests }) => {
  await page.goto('/')
  await searchBooks(page, '하루키')

  const buy = page.getByRole('link', { name: '구매하기' }).first()
  await expect(buy).toHaveAttribute('href', 'https://search.daum.net/search?w=bookpage&q=1')
  await expect(buy).toHaveAttribute('target', '_blank')
  expect(kakaoRequests).toHaveLength(1)
})

test('상세 검색은 고른 조건(저자명)으로 검색하고 검색창의 전체 검색어를 비운다', async ({
  page,
  kakaoRequests,
}) => {
  await page.goto('/')
  await searchBooks(page, '노르웨이의 숲')

  await page.getByRole('button', { name: '상세검색' }).click()
  await page.getByRole('combobox', { name: '검색 조건' }).click()
  await page.getByRole('option', { name: '저자명' }).click()
  await page.getByRole('textbox', { name: '상세 검색어' }).fill('하루키')
  await page.getByRole('button', { name: '검색하기' }).click()

  await expect(page).toHaveURL(/target=person/)
  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()
  const last = kakaoRequests.at(-1)
  expect(last?.get('query')).toBe('하루키')
  expect(last?.get('target')).toBe('person')
  await expect(page.getByRole('combobox', { name: '검색어' })).toHaveValue('')
})

test('새로고침하면 목록을 보던 줄로 돌아가고, 맨 위에 있었으면 맨 위에 남는다', async ({
  page,
}) => {
  await page.goto('/')
  await searchBooks(page, '하루키')
  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()

  // 맨 위에서 새로고침 → 검색창이 그대로 보인다
  await page.reload()
  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)

  // 목록 중간까지 내렸다가 새로고침 → 같은 줄이 화면 맨 위 근처에 있다
  await page.getByText('하루키 8', { exact: true }).scrollIntoViewIfNeeded()
  await page.mouse.wheel(0, 600)
  await expect(page.getByRole('combobox', { name: '검색어' })).not.toBeInViewport()
  await page.reload()
  await expect(page.getByRole('combobox', { name: '검색어' })).not.toBeInViewport()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
})

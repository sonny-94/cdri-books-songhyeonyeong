import { expect, searchBooks, test } from './fixtures'

test('찜한 책은 내가 찜한 책 화면에 보이고 새로고침해도 남는다', async ({
  page,
  kakaoRequests,
}) => {
  await page.goto('/')
  await searchBooks(page, '하루키')

  // 찜 버튼은 펼친 상태의 표지 위에 있다
  await page.getByRole('button', { name: '상세보기' }).first().click()
  await page.getByRole('button', { name: '하루키 1 찜하기' }).click()
  await expect(page.getByRole('button', { name: '하루키 1 찜 해제' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('link', { name: '내가 찜한 책' })
    .click()
  await expect(page).toHaveURL('/wishlist')
  await expect(page.getByText('총 1건')).toBeVisible()
  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '상세보기' }).click()
  await page.getByRole('button', { name: '하루키 1 찜 해제' }).click()
  await expect(page.getByText('찜한 책이 없습니다.')).toBeVisible()
  expect(kakaoRequests).toHaveLength(1)
})

test('탭을 옮겼다 돌아오면 마지막 검색이 그대로 있다(찜 목록에서 새로고침해도)', async ({
  page,
}) => {
  await page.goto('/')
  await searchBooks(page, '하루키')
  await expect(page.getByText('총 25건')).toBeVisible()

  const nav = page.getByRole('navigation', { name: '주 메뉴' })
  await nav.getByRole('link', { name: '내가 찜한 책' }).click()
  await expect(page).toHaveURL('/wishlist')
  await page.reload()
  await nav.getByRole('link', { name: '도서 검색' }).click()

  await expect(page).toHaveURL(/\?q=%ED%95%98%EB%A3%A8%ED%82%A4$/)
  await expect(page.getByText('하루키 1', { exact: true })).toBeVisible()
})

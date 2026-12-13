import { expect, searchBooks, test } from './fixtures'

// 다음 페이지 요청을 502 로 만든다. 브라우저가 실패한 요청을 콘솔 에러로 남기므로 그 메시지만 허용한다
test.use({ allowedConsoleErrors: [/502/] })

test('다음 페이지가 실패하면 같은 요청을 되풀이하지 않고 다시 시도 버튼을 보인다', async ({
  page,
  kakaoRequests,
}) => {
  await page.route('**/api/kakao/v3/search/book?*page=2*', (route) =>
    route.fulfill({ status: 502, json: { message: 'Bad Gateway' } }),
  )
  await page.goto('/')
  await searchBooks(page, '하루키')

  const retry = page.getByRole('button', { name: '다시 시도' })
  await expect(async () => {
    await page.mouse.wheel(0, 3000)
    await expect(retry).toBeVisible({ timeout: 500 })
  }).toPass()
  await expect(page.getByText('다음 검색 결과를 불러오지 못했습니다')).toBeVisible()

  // 실패한 페이지는 처음 요청 + 재시도 1회(retry 정책)까지만. 화면에 남아 있어도 다시 부르지 않는다
  await page.mouse.wheel(0, 3000)
  await page.waitForTimeout(1000)
  const page2Requests = () => kakaoRequests.filter((params) => params.get('page') === '2').length
  expect(page2Requests()).toBe(2)

  // 서버가 회복되면 버튼으로 이어 받는다
  await page.unroute('**/api/kakao/v3/search/book?*page=2*')
  await retry.click()
  await expect(page.getByText('하루키 11', { exact: true })).toBeVisible()
})

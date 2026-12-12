import { defineConfig, devices } from '@playwright/test'

const APP_PORT = 3100

/**
 * e2e 는 운영 빌드(next build && next start)로 돈다.
 * - hydrate 시점이 실제와 같다. dev 서버는 첫 컴파일이 느려 hydrate 전에 클릭이 들어가는 등 실제와 다른 경쟁이 생긴다.
 * - 브라우저의 /api/proxy/kakao 요청은 테스트가 page.route 로 가로채 고정 응답을 준다. 실제 REST API 키 없이 돈다(더미 값).
 * - ?q 로 바로 열면 서버가 더미 키로 카카오를 불러 실패한다(app/error.tsx). 검색 시나리오는 / 에서 검색어를 입력해 시작한다.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${APP_PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `next build && next start --port ${APP_PORT}`,
    url: `http://localhost:${APP_PORT}`,
    env: {
      KAKAO_API_BASE_URL: 'https://dapi.kakao.com',
      KAKAO_API_TIMEOUT_MS: '5000',
      KAKAO_REST_API_KEY: 'e2e-dummy-key',
    },
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
})

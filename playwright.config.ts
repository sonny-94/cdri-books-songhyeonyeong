import { defineConfig, devices } from '@playwright/test'

const APP_PORT = 3100
const FAKE_KAKAO_PORT = 3101

/**
 * e2e 는 운영 빌드(next build && next start)로 돈다.
 * - hydrate 시점이 실제와 같다. dev 서버는 첫 컴파일이 느려 hydrate 전에 클릭이 들어가는 등 실제와 다른 경쟁이 생긴다.
 * - 카카오 대신 가짜 서버(e2e/fake-kakao.mjs)를 띄우고 KAKAO_API_BASE_URL 로 가리킨다. 서버 렌더와 프록시가 둘 다 그곳을 부르므로
 *   ?q 로 바로 여는 경로도 실제와 같이 돈다. 실제 REST API 키는 쓰지 않는다(더미 값).
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${APP_PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `node e2e/fake-kakao.mjs ${FAKE_KAKAO_PORT}`,
      port: FAKE_KAKAO_PORT,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `next build && next start --port ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}`,
      env: {
        KAKAO_API_BASE_URL: `http://localhost:${FAKE_KAKAO_PORT}`,
        KAKAO_API_TIMEOUT_MS: '5000',
        KAKAO_REST_API_KEY: 'e2e-dummy-key',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
    },
  ],
})

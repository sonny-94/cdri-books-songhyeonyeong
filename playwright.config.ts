import { defineConfig, devices } from '@playwright/test'

const MOCK_PORT = 4010
const APP_PORT = 3100

/**
 * e2e 는 운영 빌드(next build && next start)로 돈다.
 * - 스트리밍 SSR·hydrate 시점이 실제와 같다. dev 서버는 첫 컴파일이 느려 hydrate 전에 클릭이 들어가는 등 실제와 다른 경쟁이 생긴다.
 * - hydration 불일치는 운영 빌드에서도 콘솔 에러(React #418 등)로 나오므로 watchConsole 이 잡는다.
 * 업스트림은 scripts/mock-api.mjs. 실제 백엔드로 돌리려면 E2E_API_BASE_URL 을 준다(워크스페이스가 쓴다).
 */
const apiBaseUrl = process.env.E2E_API_BASE_URL ?? `http://localhost:${MOCK_PORT}`

export default defineConfig({
  testDir: 'e2e',
  // mock-api 는 상태를 가진다(토글 결과). 테스트끼리 섞이지 않게 순서대로 돈다.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${APP_PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    ...(process.env.E2E_API_BASE_URL
      ? []
      : [
          {
            command: 'node scripts/mock-api.mjs',
            url: `http://localhost:${MOCK_PORT}/api/todos`,
            reuseExistingServer: !process.env.CI,
          },
        ]),
    {
      command: `next build && next start --port ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}`,
      // NEXT_PUBLIC_ 값은 빌드 때 들어가므로 build 단계에도 필요하다(같은 env 로 build && start)
      env: { NEXT_PUBLIC_MAIN_API_BASE_URL: apiBaseUrl, AUTH_API_BASE_URL: apiBaseUrl },
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
    },
  ],
})

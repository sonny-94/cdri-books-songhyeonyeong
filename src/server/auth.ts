import 'server-only'

import { cookies } from 'next/headers'
import { z } from 'zod'

import { createAxios, type Envelope } from '@/shared/axios/create-axios'
import { logError, logger } from '@/shared/log'

/**
 * 인증 토큰을 다루는 곳은 이 파일 하나다.
 * - 토큰은 httpOnly 쿠키에만 둔다. 브라우저 JS(axios 포함)는 토큰을 모르고, 붙이지도 않는다.
 * - 업스트림에 보낼 Authorization 헤더는 getAuthHeaders() 하나로 만든다.
 *   쓰는 곳은 프록시(server/upstream.ts) 하나다. 인증 API 는 브라우저 전용이고 서버 prefetch 를 하지 않는다(서버용 인증 인스턴스 없음).
 * - 쿠키는 요청마다 읽는다. 토큰을 모듈 전역(싱글턴 인스턴스의 기본 헤더 등)에 저장하지 않는다 — 요청 간에 섞인다.
 * - 401 → 로그인 이동 같은 화면 처리는 여기서도, axios 인터셉터에서도 하지 않는다(QueryCache·화면이 kind: unauthorized 를 보고 한다).
 */
const log = logger.child('auth')

const ACCESS_TOKEN_COOKIE = 'access_token'
const REFRESH_TOKEN_COOKIE = 'refresh_token'

/** 쿠키의 access token 으로 Authorization 헤더를 만든다. 쿠키가 없으면 빈 객체(헤더를 붙이지 않는다). */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value
  return token ? { authorization: `Bearer ${token}` } : {}
}

const tokensSchema = z.object({ accessToken: z.string().min(1), refreshToken: z.string().min(1) })

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
} as const

type RefreshTarget = { baseURL: string; refreshPath: string; envelope: Envelope; timeoutMs: number }

/**
 * refresh token 으로 토큰을 갱신하고 쿠키에 저장한다. 성공하면 true.
 * 실패(refresh token 없음·거절·응답 모양 다름·연결 실패)하면 두 쿠키를 지우고 false — 다음 요청이 같은 401 을 반복하지 않게.
 *
 * 쿠키를 쓸 수 있는 곳(route handler)에서만 부른다. 서버 컴포넌트는 쿠키를 쓸 수 없어서 갱신하지 않는다.
 */
export async function refreshTokens({
  baseURL,
  refreshPath,
  envelope,
  timeoutMs,
}: RefreshTarget): Promise<boolean> {
  const store = await cookies()
  const refreshToken = store.get(REFRESH_TOKEN_COOKIE)?.value
  if (refreshToken) {
    try {
      // 갱신 호출도 그 업스트림의 봉투 규약을 따른다 — 같은 클라이언트 팩토리로 보낸다(인증 헤더는 붙이지 않는다).
      const api = createAxios({ baseURL, timeoutMs, envelope })
      const tokens = tokensSchema.parse(await api.post(refreshPath, { refreshToken }))
      store.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, COOKIE_OPTIONS)
      store.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, COOKIE_OPTIONS)
      return true
    } catch (error) {
      // 갱신 실패(거절·응답 모양 다름·연결 실패)는 아래에서 쿠키를 지우는 것으로 처리한다(호출자는 원래 401 을 그대로 돌려준다).
      logError(log, 'token refresh failed', error)
    }
  }
  store.delete(ACCESS_TOKEN_COOKIE)
  store.delete(REFRESH_TOKEN_COOKIE)
  return false
}

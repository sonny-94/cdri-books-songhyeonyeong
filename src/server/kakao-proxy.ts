import 'server-only'

import { kindFromStatus } from '@/shared/error'
import { logError, logger } from '@/shared/log'

import { getKakaoHeaders } from './auth'
import { getServerEnv } from './env'

/**
 * 브라우저 → /api/kakao/<경로> → 카카오 Open API 의 <경로> 로 전달(GET 만).
 * 브라우저가 카카오를 직접 부르지 않는 이유: REST API 키를 브라우저에 노출하지 않기 위해서.
 *
 * - 허용 목록(ALLOWED_PATHS)에 없는 경로 → 404 (프록시가 카카오의 아무 API 나 여는 구멍이 되지 않게)
 * - 인증: getKakaoHeaders()(서버 env 의 REST API 키 → Authorization)를 붙인다.
 * - 카카오에 닿지 못함 → 502, 시간 초과 → 504. 바디는 { message } 하나 — 브라우저 인터셉터가 상태 코드로 분류한다.
 *
 * 카카오 응답(상태·바디)을 그대로 흘려보내야 해서 axios 가 아니라 fetch 를 쓴다. 이 파일은 eslint 의 fetch 금지 예외다.
 */
const log = logger.child('kakao-proxy')

/** 브라우저가 프록시로 부를 수 있는 카카오 경로: 다음 검색 > 책 검색 */
const ALLOWED_PATHS = ['/v3/search/book']

export async function forwardToKakao(request: Request, path: string): Promise<Response> {
  if (!ALLOWED_PATHS.includes(path)) {
    return Response.json({ message: 'Not Found' }, { status: 404 })
  }

  const { baseURL, timeoutMs } = getServerEnv().kakao
  const url = new URL(baseURL.replace(/\/$/, '') + path)
  url.search = new URL(request.url).search

  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json', ...getKakaoHeaders() },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    })
    if (response.status >= 500) {
      log.error('kakao 5xx', {
        path,
        status: response.status,
        errorKind: kindFromStatus(response.status),
      })
    }
    return new Response(response.body, {
      status: response.status,
      headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' },
    })
  } catch (error) {
    // fetch 는 AbortSignal.timeout 이 끊으면 TimeoutError, 연결 실패면 TypeError 를 던진다.
    // 카카오 주소·원인 메시지는 응답에 싣지 않는다.
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError'
    logError(log, 'kakao unreachable', error, { path, timedOut })
    return timedOut
      ? Response.json({ message: 'Upstream Timeout' }, { status: 504 })
      : Response.json({ message: 'Bad Gateway' }, { status: 502 })
  }
}

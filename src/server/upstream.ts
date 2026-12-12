import 'server-only'

import { kindFromStatus } from '@/shared/error'
import { logError, logger } from '@/shared/log'

import { getAuthHeaders, refreshTokens } from './auth'
import { getServerEnv } from './env'
import { getProxiedUpstream, isProxiedUpstream } from './upstreams'

/**
 * 브라우저 → /api/proxy/<upstream>/<경로> → 그 인증 업스트림의 <경로> 로 전달(공개 API 는 프록시를 거치지 않는다).
 * 브라우저가 업스트림을 직접 부르지 않게 하는 이유: 업스트림 주소·인증 헤더를 브라우저에 노출하지 않고, CORS 를 열지 않기 위해서.
 *
 * - 모르는 업스트림 이름 → 404
 * - 그 업스트림의 허용 목록(server/upstreams.ts 의 routes)에 없는 메서드·경로 → 404
 *   (프록시가 업스트림의 아무 경로나 여는 구멍이 되지 않게)
 * - 인증: getAuthHeaders()(쿠키 → Authorization)를 붙인다. 401 이고 업스트림에 refreshPath 가 있으면 갱신 후 1회 재시도.
 * - 업스트림에 닿지 못함 → 502, 시간 초과 → 504. 바디는 업스트림 규약과 무관한 { message } 하나 —
 *   브라우저 클라이언트의 봉투 어댑터(toError)가 상태 코드로 분류한다.
 *
 * 응답을 그대로(상태·바디) 흘려보내야 해서 봉투를 벗기는 axios 클라이언트가 아니라 fetch 를 쓴다.
 * 이 파일은 eslint 의 fetch 금지 예외다.
 */
const log = logger.child('upstream')

const notFoundResponse = () => Response.json({ message: 'Not Found' }, { status: 404 })

export async function forwardToUpstream(
  request: Request,
  upstream: string,
  path: string,
): Promise<Response> {
  if (!isProxiedUpstream(upstream)) return notFoundResponse()
  const definition = getProxiedUpstream(upstream)
  const allowed = definition.routes.some((r) => r.method === request.method && r.pattern.test(path))
  if (!allowed) return notFoundResponse()

  const { baseURL, timeoutMs } = getServerEnv().upstreams[upstream]
  const url = new URL(baseURL.replace(/\/$/, '') + path)
  url.search = new URL(request.url).search
  const body = request.method === 'GET' ? undefined : await request.text()
  const contentType = request.headers.get('content-type') ?? 'application/json'

  // 인증 헤더는 쿠키에서 매번 새로 만든다(갱신 뒤 재시도에도 같은 함수). 토큰 붙이는 로직은 server/auth.ts 하나.
  const sendToUpstream = async () =>
    fetch(url, {
      method: request.method,
      headers: {
        accept: 'application/json',
        ...(body ? { 'content-type': contentType } : {}),
        ...(await getAuthHeaders()),
      },
      body,
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    })

  try {
    let response = await sendToUpstream()
    // 401 이고 이 업스트림에 토큰 갱신이 있으면 갱신 후 1회만 재시도한다. 갱신에 실패하면 원래 401 을 그대로 돌려준다.
    if (response.status === 401 && definition.refreshPath) {
      const refreshed = await refreshTokens({
        baseURL,
        timeoutMs,
        refreshPath: definition.refreshPath,
        envelope: definition.envelope,
      })
      if (refreshed) response = await sendToUpstream()
    }
    if (response.status >= 500) {
      log.error('upstream 5xx', {
        upstream,
        path,
        method: request.method,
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
    // 업스트림 주소·원인 메시지는 응답에 싣지 않는다.
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError'
    logError(log, 'upstream unreachable', error, {
      upstream,
      path,
      method: request.method,
      timedOut,
    })
    return timedOut
      ? Response.json({ message: 'Upstream Timeout' }, { status: 504 })
      : Response.json({ message: 'Bad Gateway' }, { status: 502 })
  }
}

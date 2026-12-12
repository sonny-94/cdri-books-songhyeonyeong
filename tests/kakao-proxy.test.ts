/**
 * 카카오 앱 키는 server/auth.ts 의 getKakaoHeaders() 한 곳에서 만들고, 그것을 쓰는 곳은 프록시 하나다.
 * 프록시가 키를 붙이는지, 허용 목록 밖의 경로를 막는지, 업스트림 실패를 상태 코드로 바꾸는지 확인한다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  process.env.KAKAO_API_BASE_URL = 'http://kakao.test'
  process.env.KAKAO_REST_API_KEY = 'test-app-key'
})

vi.mock('server-only', () => ({}))

const { forwardToUpstream } = await import('@/server/upstream')

type Sent = { url: string; authorization: string | null }
let sent: Sent[] = []
let respond: () => Promise<Response>

beforeEach(() => {
  sent = []
  respond = () => Promise.resolve(Response.json({ meta: {}, documents: [] }))
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers)
      const url = input instanceof Request ? input.url : input.toString()
      sent.push({ url, authorization: headers.get('authorization') })
      return respond()
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

const viaProxy = (path: string, { upstream = 'kakao', method = 'GET', search = '?query=a' } = {}) =>
  forwardToUpstream(
    new Request(`http://fe.test/api/proxy/${upstream}${path}${search}`, { method }),
    upstream,
    path,
  )

describe('카카오 프록시', () => {
  it('서버 env 의 REST API 키를 KakaoAK 로 붙이고 쿼리를 그대로 넘긴다', async () => {
    const response = await viaProxy('/v3/search/book')
    expect(response.status).toBe(200)
    expect(sent).toEqual([
      { url: 'http://kakao.test/v3/search/book?query=a', authorization: 'KakaoAK test-app-key' },
    ])
  })

  it('허용 목록 밖(다른 경로·메서드·업스트림)은 업스트림을 부르지 않고 404', async () => {
    const responses = await Promise.all([
      viaProxy('/v2/local/search/address.json'),
      viaProxy('/v3/search/book', { method: 'POST' }),
      viaProxy('/v3/search/book', { upstream: 'unknown' }),
    ])
    expect(responses.map((r) => r.status)).toEqual([404, 404, 404])
    expect(sent).toHaveLength(0)
  })

  it('업스트림 응답(에러 포함)은 상태·바디 그대로 돌려준다', async () => {
    respond = () =>
      Promise.resolve(Response.json({ errorType: 'AccessDeniedError' }, { status: 401 }))
    const response = await viaProxy('/v3/search/book')
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ errorType: 'AccessDeniedError' })
  })

  it('시간 초과는 504, 연결 실패는 502 (업스트림 주소는 싣지 않는다)', async () => {
    respond = () => Promise.reject(new DOMException('timeout', 'TimeoutError'))
    expect((await viaProxy('/v3/search/book')).status).toBe(504)
    respond = () => Promise.reject(new TypeError('fetch failed'))
    const response = await viaProxy('/v3/search/book')
    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toEqual({ message: 'Bad Gateway' })
  })
})

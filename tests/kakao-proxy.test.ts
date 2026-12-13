/**
 * 카카오 앱 키 헤더는 shared/axios/kakao-server-axios.ts 의 getKakaoServerConfig() 한 곳에서 만든다(프록시와 서버 인스턴스가 같이 쓴다).
 * 프록시가 키를 붙이는지, 허용 목록 밖의 경로를 막는지, 업스트림 실패를 상태 코드로 바꾸는지 확인한다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  process.env.KAKAO_API_BASE_URL = 'http://kakao.test'
  process.env.KAKAO_REST_API_KEY = 'test-app-key'
})

vi.mock('server-only', () => ({}))

const { GET } = await import('@/app/api/kakao/[...path]/route')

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

const viaProxy = (path: string, search = '?query=a') =>
  GET(new Request(`http://fe.test/api/kakao${path}${search}`), {
    params: Promise.resolve({ path: path.split('/').filter(Boolean) }),
  })

describe('카카오 프록시', () => {
  it('서버 env 의 REST API 키를 KakaoAK 로 붙이고 쿼리를 그대로 넘긴다', async () => {
    const response = await viaProxy('/v3/search/book')
    expect(response.status).toBe(200)
    expect(sent).toEqual([
      { url: 'http://kakao.test/v3/search/book?query=a', authorization: 'KakaoAK test-app-key' },
    ])
  })

  it('허용 목록 밖의 경로는 카카오를 부르지 않고 404', async () => {
    const responses = await Promise.all([
      viaProxy('/v2/local/search/address.json'),
      viaProxy('/v3/search/web'),
    ])
    expect(responses.map((r) => r.status)).toEqual([404, 404])
    expect(sent).toHaveLength(0)
  })

  it('카카오 응답(에러 포함)은 상태·바디 그대로 돌려준다', async () => {
    respond = () =>
      Promise.resolve(Response.json({ errorType: 'AccessDeniedError' }, { status: 401 }))
    const response = await viaProxy('/v3/search/book')
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ errorType: 'AccessDeniedError' })
  })

  it('시간 초과는 504, 연결 실패는 502 (카카오 주소는 싣지 않는다)', async () => {
    respond = () => Promise.reject(new DOMException('timeout', 'TimeoutError'))
    expect((await viaProxy('/v3/search/book')).status).toBe(504)
    respond = () => Promise.reject(new TypeError('fetch failed'))
    const response = await viaProxy('/v3/search/book')
    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toEqual({ message: 'Bad Gateway' })
  })
})

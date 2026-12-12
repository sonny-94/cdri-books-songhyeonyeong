/**
 * 인증 헤더는 server/auth.ts 의 getAuthHeaders() 한 곳에서 만들고, 그것을 쓰는 곳은 프록시 하나다
 * (인증 API 는 브라우저 전용 — 서버용 인증 인스턴스는 없다).
 * 프록시가 쿠키의 토큰을 붙이는지, 쿠키가 없으면 붙이지 않는지, 요청마다 쿠키를 새로 읽는지,
 * 401 이면 갱신 후 1회만 재시도하는지 확인한다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type * as Upstreams from '@/server/upstreams'

const jar = vi.hoisted(() => {
  process.env.AUTH_API_BASE_URL = 'http://upstream.test'
  return new Map<string, string>()
})

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
      set: (name: string, value: string) => jar.set(name, value),
      delete: (name: string) => jar.delete(name),
    }),
}))
// 예제 인증 업스트림 auth 에는 토큰 갱신이 없다. 갱신 흐름을 시험하려고 refreshPath 를 붙인 정의로 바꾼다.
vi.mock('@/server/upstreams', async (importOriginal) => {
  const original = await importOriginal<typeof Upstreams>()
  const auth = { ...original.PROXIED_UPSTREAMS.auth, refreshPath: '/auth/refresh' }
  return { ...original, PROXIED_UPSTREAMS: { auth }, getProxiedUpstream: () => auth }
})

const { forwardToUpstream } = await import('@/server/upstream')

type Sent = { url: string; authorization: string | null }
let sent: Sent[] = []
let respond: (url: string, authorization: string | null) => Response

const ok = (data: unknown) => Response.json({ code: '0000', message: 'SUCCESS', data })

beforeEach(() => {
  jar.clear()
  sent = []
  respond = () => ok([])
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input)
      const headers = new Headers(input instanceof Request ? input.headers : init?.headers)
      const authorization = headers.get('authorization')
      sent.push({ url, authorization })
      return Promise.resolve(respond(url, authorization))
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

const viaProxy = () =>
  forwardToUpstream(new Request('http://fe.test/api/proxy/auth/api/me'), 'auth', '/api/me')

describe('인증 헤더', () => {
  it('프록시가 쿠키의 토큰으로 Authorization 을 붙인다', async () => {
    jar.set('access_token', 't1')
    await viaProxy()
    expect(sent.map((s) => s.authorization)).toEqual(['Bearer t1'])
  })

  it('쿠키가 없으면 헤더를 붙이지 않는다', async () => {
    await viaProxy()
    expect(sent.map((s) => s.authorization)).toEqual([null])
  })

  it('요청마다 쿠키를 새로 읽는다(사용자 간에 섞이지 않는다)', async () => {
    jar.set('access_token', 'user-a')
    await viaProxy()
    jar.set('access_token', 'user-b')
    await viaProxy()
    jar.clear()
    await viaProxy()
    expect(sent.map((s) => s.authorization)).toEqual(['Bearer user-a', 'Bearer user-b', null])
  })
})

describe('프록시의 401 처리', () => {
  it('갱신에 성공하면 새 토큰으로 1회 재시도한다', async () => {
    jar.set('access_token', 'old')
    jar.set('refresh_token', 'r1')
    respond = (url, authorization) => {
      if (url.endsWith('/auth/refresh')) return ok({ accessToken: 'new', refreshToken: 'r2' })
      return authorization === 'Bearer new'
        ? ok([])
        : Response.json({ code: '4100' }, { status: 401 })
    }
    const response = await viaProxy()
    expect(response.status).toBe(200)
    expect(sent.map((s) => [new URL(s.url).pathname, s.authorization])).toEqual([
      ['/api/me', 'Bearer old'],
      ['/auth/refresh', null],
      ['/api/me', 'Bearer new'],
    ])
    expect(jar.get('refresh_token')).toBe('r2')
  })

  it('갱신에 실패하면 재시도하지 않고 401 을 돌려주며 쿠키를 지운다', async () => {
    jar.set('access_token', 'old')
    jar.set('refresh_token', 'expired')
    respond = () => Response.json({ code: '4100' }, { status: 401 })
    const response = await viaProxy()
    expect(response.status).toBe(401)
    expect(sent).toHaveLength(2) // 원래 요청 + 갱신 시도
    expect(jar.size).toBe(0)
  })

  it('refresh token 이 없으면 갱신 요청 없이 401', async () => {
    respond = () => Response.json({ code: '4100' }, { status: 401 })
    const response = await viaProxy()
    expect(response.status).toBe(401)
    expect(sent).toHaveLength(1)
  })
})

import 'server-only'

/**
 * 프록시(/api/proxy/<name>/*)로 부르는 업스트림 정의.
 * 이름 하나로 정해지는 것: 서버 환경 변수 <NAME>_API_BASE_URL·<NAME>_API_TIMEOUT_MS(server/env.ts),
 * 브라우저 인스턴스의 baseURL /api/proxy/<name>(shared/axios/<name>-axios.ts), 프록시 허용 목록(routes).
 * 추가 절차: docs/data-flow.md §3, new-upstream 스킬.
 */
type Route = { method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; pattern: RegExp }

type ProxiedUpstream = {
  /** 브라우저가 프록시를 거쳐 부를 수 있는 메서드·경로(업스트림 기준 경로) */
  routes: readonly Route[]
}

const PROXIED_UPSTREAMS = {
  // 카카오 Open API — 다음 검색 > 책 검색(GET /v3/search/book). 앱 키는 프록시가 붙인다(server/auth.ts).
  kakao: {
    routes: [{ method: 'GET', pattern: /^\/v3\/search\/book$/ }],
  },
} as const satisfies Record<string, ProxiedUpstream>

export type ProxiedUpstreamName = keyof typeof PROXIED_UPSTREAMS
export const PROXIED_UPSTREAM_NAMES = Object.keys(PROXIED_UPSTREAMS) as ProxiedUpstreamName[]

export function isProxiedUpstream(value: string): value is ProxiedUpstreamName {
  return Object.hasOwn(PROXIED_UPSTREAMS, value)
}

export function getProxiedUpstream(name: ProxiedUpstreamName): ProxiedUpstream {
  return PROXIED_UPSTREAMS[name]
}

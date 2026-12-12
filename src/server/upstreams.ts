import 'server-only'

import type { Envelope } from '@/shared/axios/create-axios'
import { codeMessageDataEnvelope } from '@/shared/axios/envelopes'

/**
 * 프록시(/api/proxy/<name>/*)로 부르는 **인증 API** 업스트림 정의. 공개 API 는 프록시를 거치지 않으므로 여기 없다.
 * 이름 하나로 정해지는 것: 서버 환경 변수 <NAME>_API_BASE_URL·<NAME>_API_TIMEOUT_MS(server/env.ts),
 * 브라우저 인스턴스의 baseURL /api/proxy/<name>(shared/axios/<name>-axios.ts), 프록시 허용 목록(routes).
 * 추가 절차: docs/data-flow.md §3, new-upstream 스킬.
 */
type Route = { method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; pattern: RegExp }

type ProxiedUpstream = {
  /** 토큰 갱신 응답을 벗길 봉투(브라우저 인스턴스와 같은 것) */
  envelope: Envelope
  /** 브라우저가 프록시를 거쳐 부를 수 있는 메서드·경로(업스트림 기준 경로) */
  routes: readonly Route[]
  /** 토큰 갱신 경로. 있으면 401 에 갱신 후 1회 재시도. 응답 data 는 { accessToken, refreshToken } */
  refreshPath?: string
}

export const PROXIED_UPSTREAMS = {
  // 인증 예시(GET /api/me). 토큰 발급·갱신이 없어 refreshPath 를 두지 않는다.
  auth: {
    envelope: codeMessageDataEnvelope,
    routes: [{ method: 'GET', pattern: /^\/api\/me$/ }],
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

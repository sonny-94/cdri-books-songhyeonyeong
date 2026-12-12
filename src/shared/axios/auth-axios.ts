import { AppError } from '@/shared/error'

import { createAxios } from './create-axios'
import { codeMessageDataEnvelope } from './envelopes'

/**
 * 인증 API 인스턴스 — **브라우저 전용**. 같은 출처의 프록시(/api/proxy/auth/*)를 거치고, 프록시가 httpOnly 쿠키의 토큰을
 * Authorization 헤더로 붙인다(src/server/auth.ts getAuthHeaders, 401 이면 갱신 후 1회 재시도). 브라우저 JS 는 토큰을 모른다.
 *
 * 서버(page·view·src/server)에서는 쓰지 않는다 — 인증 도메인의 entity 를 서버 코드에서 import 하면 lint 에러다.
 * 서버 렌더 중에 불렸다면 그 화면이 인증 데이터를 서버에서 그리려 한 것이다. 조용히 넘어가지 않고 원인을 알려 주는 에러로 멈춘다.
 * (주소를 바꾸는 분기가 아니라 잘못된 사용을 막는 검사 — 환경 경계 파일.)
 */
export const authAxios = createAxios({
  baseURL: '/api/proxy/auth',
  timeoutMs: 10_000,
  envelope: codeMessageDataEnvelope,
  beforeRequest: (config) => {
    if (typeof window === 'undefined') {
      throw new AppError(
        `authAxios called during server render (${config.url}). 인증 도메인 화면은 클라이언트에서만 그린다(docs/data-flow.md §3).`,
        { kind: 'unknown' },
      )
    }
  },
})

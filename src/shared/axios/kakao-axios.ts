import { AppError } from '@/shared/error'

import { createAxios } from './create-axios'
import { kakaoEnvelope } from './envelopes'

/**
 * 카카오 Open API 인스턴스 — **브라우저 전용**. 같은 출처의 프록시(/api/proxy/kakao/*)를 거치고,
 * 프록시가 서버 env 의 REST API 키를 `Authorization: KakaoAK <키>` 로 붙인다(src/server/auth.ts getKakaoHeaders).
 * 키는 브라우저 번들·요청 어디에도 나가지 않는다.
 *
 * 서버(page·view·src/server)에서는 쓰지 않는다 — 이 인스턴스를 쓰는 entity 를 서버 코드에서 import 하면 lint 에러다.
 * 서버 렌더 중에 불렸다면 조용히 넘어가지 않고 원인을 알려 주는 에러로 멈춘다(환경 경계 파일).
 */
export const kakaoAxios = createAxios({
  baseURL: '/api/proxy/kakao',
  timeoutMs: 10_000,
  envelope: kakaoEnvelope,
  beforeRequest: (config) => {
    if (typeof window === 'undefined') {
      throw new AppError(
        `kakaoAxios called during server render (${config.url}). 카카오 API 화면은 클라이언트에서만 그린다(docs/data-flow.md §3).`,
        { kind: 'unknown' },
      )
    }
  },
})

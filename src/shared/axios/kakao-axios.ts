import { AppError } from '@/shared/error'

import { createAxios } from './create-axios'

/**
 * 카카오 Open API 브라우저 인스턴스. 같은 출처의 프록시(/api/proxy/kakao/*)를 거치고,
 * 프록시가 서버 env 의 REST API 키를 `Authorization: KakaoAK <키>` 로 붙인다(src/server/auth.ts getKakaoHeaders).
 * 키는 브라우저 번들·요청 어디에도 나가지 않는다.
 *
 * baseURL 이 상대 경로라 서버에서는 쓸 수 없다(서버가 자기 /api 를 HTTP 로 다시 부르게 된다).
 * 서버는 src/server/kakao-api.ts 로 카카오를 직접 부른다. 서버 렌더 중에 이 인스턴스가 불리면 원인을 알려 주는 에러로 멈춘다.
 */
export const kakaoAxios = createAxios({
  baseURL: '/api/proxy/kakao',
  timeoutMs: 10_000,
  beforeRequest: (config) => {
    if (typeof window === 'undefined') {
      throw new AppError(
        `kakaoAxios called on the server (${config.url}). 서버에서는 src/server/kakao-api.ts 의 인스턴스를 넘긴다.`,
        { kind: 'unknown' },
      )
    }
  },
})

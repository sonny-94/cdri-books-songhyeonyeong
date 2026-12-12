import { publicEnv } from '@/shared/config/public-env'

import { createAxios } from './create-axios'
import { codeMessageDataEnvelope } from './envelopes'

/**
 * 공개 API 인스턴스. 절대 주소라 서버 prefetch 와 브라우저가 같은 인스턴스로 직접 부른다(프록시 없음).
 * 인증 헤더를 붙이지 않는다 — 인증이 필요한 엔드포인트는 auth-axios(브라우저 전용, 프록시 경유)로.
 */
export const mainAxios = createAxios({
  baseURL: publicEnv.MAIN_API_BASE_URL,
  timeoutMs: 10_000,
  envelope: codeMessageDataEnvelope,
})

import 'server-only'

import { getServerEnv } from './env'

/**
 * 업스트림 인증 헤더를 만드는 곳은 이 파일 하나다. 쓰는 곳은 프록시(server/kakao-proxy.ts)와 서버 인스턴스(server/kakao-api.ts).
 *
 * 카카오 Open API 는 앱 고정 키(REST API 키)로 인증한다. 키는 서버 env(KAKAO_REST_API_KEY)에만 있고
 * 브라우저 번들·브라우저 요청 어디에도 나가지 않는다. 모듈 전역(인스턴스 기본 헤더 등)에 저장하지 않고 요청마다 만든다.
 */
export function getKakaoHeaders(): Record<string, string> {
  return { authorization: `KakaoAK ${getServerEnv().kakao.restApiKey}` }
}

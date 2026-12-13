import { createAxios } from './create-axios'

/**
 * 카카오 Open API 브라우저 인스턴스. 같은 출처의 프록시(/api/kakao/*)를 거치고,
 * 프록시가 서버 env 의 REST API 키를 `Authorization: KakaoAK <키>` 로 붙인다(kakao-server-axios.ts getKakaoServerConfig).
 * 키는 브라우저 번들·요청 어디에도 나가지 않는다.
 *
 * baseURL 이 상대 경로라 브라우저 전용이다. 서버는 kakao-server-axios.ts 의 getServerKakaoApi 로 카카오를 직접 부른다.
 */
export const kakaoAxios = createAxios({ baseURL: '/api/kakao', timeoutMs: 10_000 })

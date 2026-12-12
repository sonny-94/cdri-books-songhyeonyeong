import { kakaoAxios } from '@/shared/axios/kakao-axios'

/**
 * 카카오 Open API(kakao) 도메인 — 브라우저 전용. 프록시(/api/proxy/kakao)가 서버 env 의 REST API 키를 붙인다.
 * 이 entity 를 서버 코드(app·views·src/server)에서 import 하면 lint 에러다(서버 prefetch 금지).
 */
export const bookApi = {
  search: (params: {
    query: string
    sort?: 'accuracy' | 'latest'
    page?: number
    size?: number
    target?: 'title' | 'isbn' | 'publisher' | 'person'
  }) => kakaoAxios.get('/v3/search/book', { params }),
}

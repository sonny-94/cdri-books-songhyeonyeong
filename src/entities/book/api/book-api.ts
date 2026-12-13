import type { Api } from '@/shared/axios/create-axios'
import { kakaoAxios } from '@/shared/axios/kakao-axios'

type BookSearchRequest = {
  query: string
  sort?: 'accuracy' | 'latest'
  page?: number
  size?: number
  target?: 'title' | 'isbn' | 'publisher' | 'person'
}

/**
 * 카카오 책 검색 엔드포인트. 부르는 인스턴스는 환경마다 다르다:
 * 브라우저는 kakaoAxios(프록시 경유, 기본값), 서버 렌더는 shared/axios/kakao-server-axios.ts 의 getServerKakaoApi()를 넘긴다.
 */
export const bookApi = {
  search: (params: BookSearchRequest, http: Api = kakaoAxios) =>
    http.get('/v3/search/book', { params }),
}

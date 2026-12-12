import 'server-only'

import { type Api, createAxios } from '@/shared/axios/create-axios'

import { getKakaoHeaders } from './auth'
import { getServerEnv } from './env'

/**
 * 서버에서 카카오 Open API 를 직접 부르는 인스턴스(첫 페이지 서버 렌더용).
 * 브라우저 인스턴스(kakao-axios)와 에러 변환은 같고, 주소·키만 다르다: 프록시를 거치지 않고 카카오로 바로, 키는 서버 env 에서.
 * env 를 첫 호출 때 읽도록 함수로 감싼다 — 빌드(next build) 때는 env 가 없어도 된다.
 */
export function getServerKakaoApi(): Api {
  const { baseURL, timeoutMs } = getServerEnv().upstreams.kakao
  return createAxios({ baseURL, timeoutMs, headers: getKakaoHeaders() })
}

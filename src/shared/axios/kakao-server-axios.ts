import 'server-only'

import { z } from 'zod'

import { type Api, createAxios } from './create-axios'

/**
 * 서버에서 카카오 Open API 를 부를 때의 설정과 인스턴스. 브라우저 인스턴스(kakao-axios)와 다른 것은 주소와 키 헤더뿐이다:
 * 브라우저는 같은 출처 프록시(/api/kakao)로, 서버는 카카오로 바로 REST API 키를 붙여 부른다.
 * - process.env 를 읽는 곳은 이 파일뿐이다(eslint). 키는 NEXT_PUBLIC_ 에 넣지 않는다.
 * - import 'server-only': 클라이언트 컴포넌트가 import 하면 빌드가 실패한다 — 키가 브라우저 번들에 섞이지 않는다.
 * - 쓰는 곳은 app 뿐이다(eslint): 서버 렌더(app/page.tsx)와 프록시 route(app/api/kakao).
 * - env 는 첫 호출 때 읽는다 — 빌드(next build) 때는 env 가 없어도 된다.
 */
const envSchema = z.object({
  KAKAO_API_BASE_URL: z.url(),
  KAKAO_API_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  KAKAO_REST_API_KEY: z.string().min(1),
})

type KakaoServerConfig = {
  baseURL: string
  timeoutMs: number
  headers: { authorization: string }
}

let cached: KakaoServerConfig | undefined

/** 카카오 주소·타임아웃·인증 헤더(KakaoAK <키>). env 가 틀리면 어떤 키가 틀렸는지 알려 주며 던진다 */
export function getKakaoServerConfig(): KakaoServerConfig {
  if (cached) return cached
  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success) {
    const keys = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ')
    throw new Error(`Invalid server env: ${keys}. See .env.example`)
  }
  cached = {
    baseURL: parsed.data.KAKAO_API_BASE_URL,
    timeoutMs: parsed.data.KAKAO_API_TIMEOUT_MS,
    headers: { authorization: `KakaoAK ${parsed.data.KAKAO_REST_API_KEY}` },
  }
  return cached
}

/** 서버 렌더에서 카카오를 직접 부르는 인스턴스. `bookQueries.search(filter, getServerKakaoApi())` 처럼 넘긴다 */
export function getServerKakaoApi(): Api {
  return createAxios(getKakaoServerConfig())
}

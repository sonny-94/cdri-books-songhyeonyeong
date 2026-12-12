import 'server-only'

import { z } from 'zod'

import { PROXIED_UPSTREAM_NAMES, type ProxiedUpstreamName } from './upstreams'

/**
 * 서버 전용 환경 변수. process.env 를 읽는 곳은 이 파일뿐이다(eslint).
 * 프록시로 부르는 인증 업스트림마다 <NAME>_API_BASE_URL(필수), <NAME>_API_TIMEOUT_MS(기본 5000)를 읽는다.
 * 목록은 server/upstreams.ts — 추가하면 검증 대상도 자동으로 늘어난다.
 *
 * 값이 틀리면 첫 사용 시점에 어떤 키가 왜 틀렸는지 알려 주며 실패한다.
 * 빌드 단계(next build)에서는 읽지 않도록 함수로 감싼다 — 빌드 머신에 운영 값이 없어도 빌드된다.
 *
 * 비밀은 절대 NEXT_PUBLIC_ 에 넣지 않는다.
 */
const upstreamSchema = z.object({
  baseURL: z.url(),
  timeoutMs: z.coerce.number().int().positive().default(5000),
})

type UpstreamEnv = z.infer<typeof upstreamSchema>
type ServerEnv = { upstreams: Record<ProxiedUpstreamName, UpstreamEnv>; kakaoRestApiKey: string }

let cached: ServerEnv | undefined

export function getServerEnv(): ServerEnv {
  if (cached) return cached
  const errors: string[] = []
  const upstreams = {} as Record<ProxiedUpstreamName, UpstreamEnv>
  for (const name of PROXIED_UPSTREAM_NAMES) {
    const prefix = name.toUpperCase()
    const parsed = upstreamSchema.safeParse({
      baseURL: process.env[`${prefix}_API_BASE_URL`],
      timeoutMs: process.env[`${prefix}_API_TIMEOUT_MS`],
    })
    if (parsed.success) upstreams[name] = parsed.data
    else
      errors.push(
        ...parsed.error.issues.map(
          (i) => `${prefix}_API_${i.path[0] === 'baseURL' ? 'BASE_URL' : 'TIMEOUT_MS'}`,
        ),
      )
  }
  // 카카오 REST API 키(비밀). 프록시가 kakao 업스트림에 붙인다(server/auth.ts getKakaoHeaders).
  const kakaoRestApiKey = z.string().min(1).safeParse(process.env.KAKAO_REST_API_KEY)
  if (!kakaoRestApiKey.success) errors.push('KAKAO_REST_API_KEY')
  if (errors.length || !kakaoRestApiKey.success)
    throw new Error(`Invalid server env: ${errors.join(', ')}. See .env.example`)
  cached = { upstreams, kakaoRestApiKey: kakaoRestApiKey.data }
  return cached
}

import 'server-only'

import { z } from 'zod'

/**
 * 서버 전용 환경 변수. process.env 를 읽는 곳은 이 파일뿐이다(eslint).
 * 값이 틀리면 첫 사용 시점에 어떤 키가 틀렸는지 알려 주며 실패한다.
 * 빌드 단계(next build)에서는 읽지 않도록 함수로 감싼다 — 빌드 머신에 운영 값이 없어도 빌드된다.
 *
 * 비밀(KAKAO_REST_API_KEY)은 절대 NEXT_PUBLIC_ 에 넣지 않는다.
 */
const envSchema = z.object({
  KAKAO_API_BASE_URL: z.url(),
  KAKAO_API_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  KAKAO_REST_API_KEY: z.string().min(1),
})

type ServerEnv = { kakao: { baseURL: string; timeoutMs: number; restApiKey: string } }

let cached: ServerEnv | undefined

export function getServerEnv(): ServerEnv {
  if (cached) return cached
  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success) {
    const keys = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ')
    throw new Error(`Invalid server env: ${keys}. See .env.example`)
  }
  cached = {
    kakao: {
      baseURL: parsed.data.KAKAO_API_BASE_URL,
      timeoutMs: parsed.data.KAKAO_API_TIMEOUT_MS,
      restApiKey: parsed.data.KAKAO_REST_API_KEY,
    },
  }
  return cached
}

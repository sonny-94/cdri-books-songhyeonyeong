/**
 * 업스트림별 응답 봉투 어댑터. 업스트림을 추가할 때 봉투 규약이 다르면 여기에 어댑터를 하나 더 만든다.
 */
import { z } from 'zod'

import { AppError, kindFromStatus } from '@/shared/error'

import type { Envelope } from './create-axios'

/**
 * 카카오 Open API(dapi.kakao.com) 규약: 봉투 없음.
 * - 2xx: 바디 자체가 data({ meta, documents }) — 모양 검증은 repository 의 zod 가 한다.
 * - 4xx/5xx: { errorType, message } — 업무 코드 대신 errorType 을 code 로 싣고 kind 는 상태 코드로 정한다.
 *   (401 AccessDeniedError: 키 오류, 400 MissingParameter·InvalidArgument: 요청 오류)
 */
const KAKAO_ERROR = z.object({ errorType: z.string(), message: z.string().nullish() })

export const kakaoEnvelope: Envelope = {
  unwrap(body) {
    return body
  },
  toError(status, body) {
    const parsed = KAKAO_ERROR.safeParse(body)
    const code = parsed.success ? parsed.data.errorType : undefined
    return new AppError(`HTTP ${status}${code ? ` ${code}` : ''}`, {
      kind: kindFromStatus(status),
      status,
      code,
    })
  },
}

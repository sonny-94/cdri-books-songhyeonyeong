/**
 * 업스트림별 응답 봉투 어댑터. 업스트림을 추가할 때 봉투 규약이 다르면 여기에 어댑터를 하나 더 만든다.
 */
import { z } from 'zod'

import { AppError, type AppErrorKind, kindFromStatus } from '@/shared/error'

import type { Envelope } from './create-axios'

/**
 * 백엔드 규약: { code: "0000" | 업무코드, message, data }
 * 업무 코드 → kind 는 be 의 ResultCode 와 같다. 표에 없는 코드는 HTTP 상태로 판단한다.
 */
const CODE_MESSAGE_DATA = z.object({
  code: z.string(),
  message: z.string().nullish(),
  data: z.unknown(),
})

const BE_KIND_BY_CODE: Partial<Record<string, AppErrorKind>> = {
  '1000': 'validation',
  '2000': 'not_found',
  '4100': 'unauthorized',
  '8000': 'server',
  '8001': 'timeout', // be 가 부른 외부 연동의 시간 초과(HTTP 502)
  '9999': 'server',
}

export const codeMessageDataEnvelope: Envelope = {
  unwrap(body, status) {
    const { code, data } = CODE_MESSAGE_DATA.parse(body) // 모양이 다르면 ZodError → contract
    if (code !== '0000')
      throw new AppError(`business code ${code}`, { kind: 'business', status, code })
    return data
  },
  toError(status, body) {
    const parsed = CODE_MESSAGE_DATA.safeParse(body)
    const code = parsed.success ? parsed.data.code : undefined
    const kind = (code === undefined ? undefined : BE_KIND_BY_CODE[code]) ?? kindFromStatus(status)
    return new AppError(`HTTP ${status}${code ? ` code ${code}` : ''}`, { kind, status, code })
  },
}

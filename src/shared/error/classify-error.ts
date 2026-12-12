import { isAxiosError } from 'axios'
import { ZodError } from 'zod'

import { type AppErrorKind, isAppError } from './app-error'

type ErrorClass = {
  kind: AppErrorKind
  /** HTTP 상태 코드(응답이 있었을 때) */
  status: number | undefined
  /** 백엔드 업무 코드(ApiResponse.code) */
  code: string | undefined
  /** 같은 요청을 다시 보내면 나아질 가능성이 있는가 */
  retryable: boolean
  /** 사용자에게 보여 줄 문장 */
  message: string
  /** 운영 로그 레벨. 사용자 쪽 문제(4xx·업무 거절)는 warn, 시스템 문제는 error */
  logLevel: 'warn' | 'error'
}

const MESSAGES: Record<AppErrorKind, string> = {
  network: '네트워크에 연결할 수 없습니다. 연결을 확인한 뒤 다시 시도해 주세요.',
  timeout: '응답이 늦어지고 있습니다. 잠시 뒤 다시 시도해 주세요.',
  validation: '입력한 값을 확인해 주세요.',
  unauthorized: '검색 서비스 인증에 실패했습니다. 잠시 후 다시 시도해 주세요.',
  forbidden: '이 작업을 할 권한이 없습니다.',
  not_found: '요청한 항목을 찾을 수 없습니다.',
  business: '요청을 처리할 수 없습니다.',
  contract: '일시적인 오류가 발생했습니다. 문제가 계속되면 문의해 주세요.',
  server: '서버에 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.',
  unknown: '알 수 없는 오류가 발생했습니다.',
}

const RETRYABLE = new Set<AppErrorKind>(['network', 'timeout', 'server'])
const USER_SIDE = new Set<AppErrorKind>([
  'validation',
  'unauthorized',
  'forbidden',
  'not_found',
  'business',
])

/** status 코드를 kind 로. 봉투 어댑터와 axios 에러 분류가 같이 쓴다. */
export function kindFromStatus(status: number): AppErrorKind {
  if (status === 400 || status === 422) return 'validation'
  if (status === 401) return 'unauthorized'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not_found'
  if (status === 408 || status === 504) return 'timeout'
  if (status >= 500) return 'server'
  return 'unknown'
}

/** axios 가 응답 없이 실패할 때 붙이는 시간 초과 코드 */
const TIMEOUT_CODES = new Set(['ECONNABORTED', 'ETIMEDOUT'])

function toKindStatusCode(error: unknown): Pick<ErrorClass, 'kind' | 'status' | 'code'> {
  if (isAppError(error)) return { kind: error.kind, status: error.status, code: error.code }
  if (isAxiosError<unknown>(error)) {
    // 응답이 없으면 요청이 닿지 못한 것(시간 초과 또는 연결 실패).
    // 응답이 있는 실패는 api 클라이언트가 업스트림 봉투 어댑터(toError)로 AppError 로 바꿔 던진다.
    // 여기 오는 것은 클라이언트를 거치지 않은 axios 에러뿐이라 상태 코드로만 판단한다.
    if (!error.response) {
      const kind = TIMEOUT_CODES.has(error.code ?? '') ? 'timeout' : 'network'
      return { kind, status: undefined, code: undefined }
    }
    const { status } = error.response
    return { kind: kindFromStatus(status), status, code: undefined }
  }
  // 응답 모양이 계약(zod 스키마)과 다름 — 봉투 검사(api 인터셉터)와 repository 의 parse 둘 다
  if (error instanceof ZodError) return { kind: 'contract', status: undefined, code: undefined }
  return { kind: 'unknown', status: undefined, code: undefined }
}

/** 어떤 값이 던져져도 같은 모양으로 분류한다. UI·로거·재시도 정책은 이 결과만 본다. */
export function classifyError(error: unknown): ErrorClass {
  const { kind, status, code } = toKindStatusCode(error)
  return {
    kind,
    status,
    code,
    retryable: RETRYABLE.has(kind),
    message: MESSAGES[kind],
    logLevel: USER_SIDE.has(kind) ? 'warn' : 'error',
  }
}

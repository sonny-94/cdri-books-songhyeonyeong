/**
 * 앱이 직접 만드는 에러 타입. 전송 실패(axios)·계약 위반(zod)은 원래 에러 그대로 두고,
 * 그 밖에 앱이 판단한 실패(업무 코드 거절 등)만 AppError 로 던진다.
 * 받는 곳은 classifyError 로만 판단한다. 문자열 메시지를 정규식으로 뒤져 종류를 맞히지 않는다.
 */
export type AppErrorKind =
  | 'network' // 요청이 서버에 닿지 못함(오프라인, DNS, 연결 거부)
  | 'timeout' // 정해진 시간 안에 응답 없음
  | 'validation' // 400 — 요청 값이 틀림
  | 'unauthorized' // 401 — 업스트림 인증 실패(카카오 REST API 키 오류)
  | 'forbidden' // 403
  | 'not_found' // 404
  | 'business' // 2xx 인데 응답 봉투의 code 가 성공이 아님(업무 규칙 위반)
  | 'contract' // 응답 모양이 계약(zod 스키마)과 다름 — 프론트·백엔드 불일치
  | 'server' // 5xx
  | 'unknown'

type AppErrorInit = {
  kind: AppErrorKind
  status?: number
  /** 백엔드 업무 코드(ApiResponse.code) */
  code?: string
}

export class AppError extends Error {
  readonly kind: AppErrorKind
  readonly status: number | undefined
  readonly code: string | undefined

  constructor(message: string, init: AppErrorInit) {
    super(message)
    this.name = 'AppError'
    this.kind = init.kind
    this.status = init.status
    this.code = init.code
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError
}

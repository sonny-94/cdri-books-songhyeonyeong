/**
 * 앱이 직접 만드는 에러 타입. 전송 실패(axios)·계약 위반(zod)은 원래 에러 그대로 두고,
 * 카카오가 에러 바디({ errorType, message })로 답한 실패는 createAxios 의 응답 인터셉터가 AppError 로 바꾼다.
 * 받는 곳은 classifyError 로만 판단한다. 문자열 메시지를 정규식으로 뒤져 종류를 맞히지 않는다.
 */
export type AppErrorKind =
  | 'network' // 요청이 서버에 닿지 못함(오프라인, DNS, 연결 거부)
  | 'timeout' // 정해진 시간 안에 응답 없음
  | 'validation' // 400 — 요청 값이 틀림
  | 'unauthorized' // 401 — 업스트림 인증 실패(카카오 REST API 키 오류)
  | 'forbidden' // 403
  | 'not_found' // 404
  | 'contract' // 응답 모양이 zod 스키마와 다름 — 카카오 응답이 문서와 달라짐
  | 'server' // 5xx
  | 'unknown'

type AppErrorInit = {
  kind: AppErrorKind
  status?: number
  /** 카카오 에러 바디의 errorType(예: InvalidArgument) */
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

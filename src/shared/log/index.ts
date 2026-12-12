/**
 * 로거는 이 파일 하나다. console 은 여기서만 쓴다(eslint no-console).
 * - 서버: JSON 한 줄(수집기가 그대로 파싱). 브라우저: console 에 사람이 읽는 형태.
 * - 필드에는 원시값만 넣는다. 에러 객체·요청/응답 바디·헤더는 넣지 않는다(토큰·개인정보 유출 방지).
 *   에러는 toErrorFields 로 kind/status/code(계약 위반이면 틀린 경로)만 뽑아 넣는다.
 * - 외부 수집기(Sentry 등)를 붙일 때는 write 한 곳만 바꾼다.
 */
import { ZodError } from 'zod'

import { classifyError } from '@/shared/error'

type Level = 'debug' | 'info' | 'warn' | 'error'
type Primitive = string | number | boolean | null | undefined
export type LogFields = Record<string, Primitive>

export type Logger = {
  debug(message: string, fields?: LogFields): void
  info(message: string, fields?: LogFields): void
  warn(message: string, fields?: LogFields): void
  error(message: string, fields?: LogFields): void
  child(scope: string): Logger
}

const isServer = typeof window === 'undefined'

function writeLogLine(level: Level, scope: string, message: string, fields: LogFields = {}) {
  if (level === 'debug' && process.env.NODE_ENV === 'production') return
  if (isServer) {
    const line = JSON.stringify({
      time: new Date().toISOString(),
      level,
      scope,
      message,
      ...fields,
    })
    if (level === 'error' || level === 'warn') console.error(line)
    else console.log(line)
    return
  }
  console[level](`[${scope}] ${message}`, fields)
}

function createLogger(scope: string): Logger {
  return {
    debug: (m, f) => writeLogLine('debug', scope, m, f),
    info: (m, f) => writeLogLine('info', scope, m, f),
    warn: (m, f) => writeLogLine('warn', scope, m, f),
    error: (m, f) => writeLogLine('error', scope, m, f),
    child: (sub) => createLogger(`${scope}.${sub}`),
  }
}

export const logger = createLogger('app')

/** 에러를 로그에 안전한 필드로 바꾼다. message·stack·cause 는 싣지 않는다. */
function toErrorFields(error: unknown): LogFields {
  const { kind, status, code } = classifyError(error)
  // 계약 위반이면 어느 경로가 틀렸는지만 남긴다. 값은 남기지 않는다(개인정보가 섞일 수 있다).
  const contractPaths = error instanceof ZodError ? listZodIssuePaths(error) : undefined
  return { errorKind: kind, status, code, contractPaths }
}

function listZodIssuePaths(error: ZodError) {
  return error.issues
    .map((issue) => issue.path.join('.') || '(root)')
    .slice(0, 10)
    .join(',')
}

/** 분류 결과의 logLevel 로 남긴다. 4xx 성격은 warn, 시스템 문제는 error. */
export function logError(log: Logger, message: string, error: unknown, fields: LogFields = {}) {
  const { logLevel } = classifyError(error)
  log[logLevel](message, { ...toErrorFields(error), ...fields })
}

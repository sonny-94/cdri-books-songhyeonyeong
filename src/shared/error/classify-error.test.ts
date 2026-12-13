import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { AppError } from './app-error'
import { classifyError, kindFromStatus } from './classify-error'

function httpError(status: number, data: unknown) {
  const response = {
    status,
    data,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
  } as AxiosResponse
  return new AxiosError(`HTTP ${status}`, 'ERR_BAD_RESPONSE', undefined, undefined, response)
}

describe('classifyError', () => {
  it('응답 없는 axios 실패: 시간 초과 코드면 timeout, 아니면 network', () => {
    expect(classifyError(new AxiosError('t', 'ECONNABORTED')).kind).toBe('timeout')
    expect(classifyError(new AxiosError('t', 'ETIMEDOUT')).kind).toBe('timeout')
    expect(classifyError(new AxiosError('down', 'ERR_NETWORK'))).toMatchObject({
      kind: 'network',
      retryable: true,
    })
  })

  it('클라이언트를 거치지 않은 응답 있는 axios 실패는 상태 코드로', () => {
    expect(classifyError(httpError(503, '<html>'))).toMatchObject({ kind: 'server', status: 503 })
    expect(classifyError(httpError(403, {})).kind).toBe('forbidden')
  })

  it('ZodError 는 contract (재시도하지 않음)', () => {
    const error = z.object({ id: z.number() }).safeParse({ id: 'x' }).error
    expect(classifyError(error)).toMatchObject({
      kind: 'contract',
      retryable: false,
      logLevel: 'error',
    })
  })

  it('AppError 는 kind 를 그대로 쓴다', () => {
    expect(
      classifyError(
        new AppError('x', { kind: 'unauthorized', status: 401, code: 'AccessDeniedError' }),
      ),
    ).toMatchObject({
      kind: 'unauthorized',
      code: 'AccessDeniedError',
      logLevel: 'warn',
    })
  })

  it('모르는 값도 같은 모양으로 분류한다', () => {
    expect(classifyError('boom')).toMatchObject({ kind: 'unknown', retryable: false })
  })

  it('status → kind', () => {
    expect([400, 401, 403, 404, 408, 500, 504, 418].map(kindFromStatus)).toEqual([
      'validation',
      'unauthorized',
      'forbidden',
      'not_found',
      'timeout',
      'server',
      'timeout',
      'unknown',
    ])
  })
})

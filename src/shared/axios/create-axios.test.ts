import { type AxiosAdapter, AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'

import { classifyError } from '@/shared/error'

import { createAxios, type Envelope } from './create-axios'
import { kakaoEnvelope } from './envelopes'

/**
 * 네트워크 없이 인터셉터를 시험하려고 axios 어댑터를 바꿔 끼운다.
 * 실제 어댑터처럼 2xx 가 아니면 응답을 단 AxiosError 로 거절한다(axios 의 validateStatus 기본 동작).
 */
function respond(status: number, data: unknown): AxiosAdapter {
  return (config) => {
    const response: AxiosResponse = {
      status,
      statusText: '',
      data,
      headers: new AxiosHeaders(),
      config,
    }
    return status < 400
      ? Promise.resolve(response)
      : Promise.reject(
          new AxiosError(`HTTP ${status}`, 'ERR_BAD_RESPONSE', config, undefined, response),
        )
  }
}

const client = (envelope: Envelope, status: number, data: unknown) =>
  createAxios({
    baseURL: 'http://upstream.test',
    timeoutMs: 1000,
    envelope,
    adapter: respond(status, data),
  })

async function classified(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    const { kind, status, code } = classifyError(error)
    return { kind, status, code }
  }
  return 'no-throw'
}

describe('응답 없는 실패', () => {
  it('axios 시간 초과·연결 실패는 그대로 던져 timeout/network 로 분류된다', async () => {
    const fail =
      (code: string): AxiosAdapter =>
      (config) =>
        Promise.reject(new AxiosError('x', code, config))
    const api = (code: string) =>
      createAxios({
        baseURL: 'http://u.test',
        timeoutMs: 1,
        envelope: kakaoEnvelope,
        adapter: fail(code),
      })
    await expect(classified(api('ECONNABORTED').get('/x'))).resolves.toMatchObject({
      kind: 'timeout',
    })
    await expect(classified(api('ERR_NETWORK').get('/x'))).resolves.toMatchObject({
      kind: 'network',
    })
  })
})

describe('createAxios — 카카오 Open API(봉투 없음, 에러 { errorType, message })', () => {
  it('2xx 바디를 그대로 돌려준다(검증은 repository)', async () => {
    const body = { meta: { total_count: 0, pageable_count: 0, is_end: true }, documents: [] }
    await expect(client(kakaoEnvelope, 200, body).get('/v3/search/book')).resolves.toEqual(body)
  })

  it('에러 응답은 상태 코드로 분류하고 errorType 을 code 로 싣는다', async () => {
    await expect(
      classified(
        client(kakaoEnvelope, 401, {
          errorType: 'AccessDeniedError',
          message: 'wrong appKey format',
        }).get('/x'),
      ),
    ).resolves.toEqual({ kind: 'unauthorized', status: 401, code: 'AccessDeniedError' })
    await expect(
      classified(client(kakaoEnvelope, 400, { errorType: 'MissingParameter' }).get('/x')),
    ).resolves.toEqual({ kind: 'validation', status: 400, code: 'MissingParameter' })
    // 프록시가 업스트림에 닿지 못했을 때의 { message } 바디도 상태 코드로 분류한다
    await expect(
      classified(client(kakaoEnvelope, 504, { message: 'Upstream Timeout' }).get('/x')),
    ).resolves.toMatchObject({ kind: 'timeout', status: 504 })
    await expect(classified(client(kakaoEnvelope, 502, '<html>').get('/x'))).resolves.toEqual({
      kind: 'server',
      status: 502,
      code: undefined,
    })
  })
})

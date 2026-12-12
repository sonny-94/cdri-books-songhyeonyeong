import { type AxiosAdapter, AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { AppError, classifyError } from '@/shared/error'

import { createAxios, type Envelope } from './create-axios'
import { codeMessageDataEnvelope } from './envelopes'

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

/**
 * 봉투가 다른 두 번째 업스트림(가짜): { ok: boolean, result, error: { reason } }
 * 팩토리가 업스트림마다 다른 봉투를 다룰 수 있는지 확인하는 용도다.
 */
const OK_RESULT = z.object({
  ok: z.boolean(),
  result: z.unknown().optional(),
  error: z.object({ reason: z.string() }).optional(),
})
const okResultEnvelope: Envelope = {
  unwrap(body, status) {
    const parsed = OK_RESULT.parse(body)
    if (!parsed.ok)
      throw new AppError('rejected', { kind: 'business', status, code: parsed.error?.reason })
    return parsed.result
  },
  toError(status, body) {
    const parsed = OK_RESULT.safeParse(body)
    const reason = parsed.success ? parsed.data.error?.reason : undefined
    return new AppError(`HTTP ${status}`, {
      kind: reason === 'NO_SUCH_ITEM' ? 'not_found' : 'server',
      status,
      code: reason,
    })
  },
}

describe('createAxios — be 봉투 { code, message, data }', () => {
  it('성공 봉투의 data 만 돌려준다', async () => {
    await expect(
      client(codeMessageDataEnvelope, 200, { code: '0000', message: 'SUCCESS', data: [1] }).get(
        '/x',
      ),
    ).resolves.toEqual([1])
  })

  it('code 가 성공이 아니면 business (업무 코드 보존)', async () => {
    const api = client(codeMessageDataEnvelope, 200, {
      code: '3001',
      message: '재고 없음',
      data: null,
    })
    await expect(classified(api.get('/x'))).resolves.toEqual({
      kind: 'business',
      status: 200,
      code: '3001',
    })
  })

  it('봉투가 아니면(HTML 등) contract', async () => {
    await expect(
      classified(client(codeMessageDataEnvelope, 200, '<html>').get('/x')),
    ).resolves.toMatchObject({ kind: 'contract' })
  })

  it('에러 응답은 업무 코드를 HTTP 상태보다 먼저 본다(502 + 8001 → timeout)', async () => {
    const api = client(codeMessageDataEnvelope, 502, {
      code: '8001',
      message: 'Upstream Timeout',
      data: null,
    })
    await expect(classified(api.get('/x'))).resolves.toEqual({
      kind: 'timeout',
      status: 502,
      code: '8001',
    })
  })

  it('업무 코드가 없으면 상태 코드로(프록시의 504 { message })', async () => {
    const api = client(codeMessageDataEnvelope, 504, { message: 'Upstream Timeout' })
    await expect(classified(api.get('/x'))).resolves.toEqual({
      kind: 'timeout',
      status: 504,
      code: undefined,
    })
  })
})

describe('createAxios — 봉투가 다른 두 번째 업스트림', () => {
  it('같은 팩토리로 다른 봉투를 벗긴다', async () => {
    await expect(
      client(okResultEnvelope, 200, { ok: true, result: { id: 7 } }).get('/x'),
    ).resolves.toEqual({ id: 7 })
  })

  it('업무 실패·에러 응답을 그 업스트림 규약으로 분류한다', async () => {
    await expect(
      classified(
        client(okResultEnvelope, 200, { ok: false, error: { reason: 'LIMIT' } }).get('/x'),
      ),
    ).resolves.toEqual({
      kind: 'business',
      status: 200,
      code: 'LIMIT',
    })
    await expect(
      classified(
        client(okResultEnvelope, 404, { ok: false, error: { reason: 'NO_SUCH_ITEM' } }).get('/x'),
      ),
    ).resolves.toEqual({
      kind: 'not_found',
      status: 404,
      code: 'NO_SUCH_ITEM',
    })
  })

  it('be 봉투를 받으면 contract 로 실패한다(봉투가 섞이지 않는다)', async () => {
    await expect(
      classified(client(okResultEnvelope, 200, { code: '0000', data: [] }).get('/x')),
    ).resolves.toMatchObject({ kind: 'contract' })
  })
})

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
        envelope: codeMessageDataEnvelope,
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

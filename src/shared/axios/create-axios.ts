/**
 * axios 인스턴스를 만드는 곳은 이 파일뿐이다(eslint: axios.create 금지). 도메인(업스트림)마다 인스턴스 파일을 하나씩 둔다.
 * - 공개 API: 절대 baseURL 인스턴스 하나(예: main-axios.ts). 서버 prefetch 와 브라우저가 둘 다 직접 부른다. 프록시 없음.
 * - 인증 API: 브라우저 전용(예: auth-axios.ts). baseURL `/api/proxy/<upstream>` — 프록시가 쿠키의 토큰을 붙인다.
 * 인스턴스는 entities/<domain>/api 에서만 import 한다(eslint).
 *
 * 응답 봉투는 업스트림마다 다를 수 있다. 응답 인터셉터가 업스트림별 어댑터(envelopes.ts)를 부른다.
 * - 2xx → unwrap(body): 성공이면 data, 업무 실패면 AppError(business), 봉투 모양이 다르면 ZodError(contract)
 * - 4xx/5xx → toError(status, body): 업무 코드를 읽어 AppError 로(못 읽으면 상태 코드로)
 * - 응답 없음(시간 초과·연결 실패) → AxiosError 그대로(classifyError 가 timeout/network)
 *
 * 인터셉터는 분류만 한다. 토스트·console·로그인 이동, baseURL 을 보고 갈라지는 분기는 두지 않는다.
 */
import axios, { type AxiosRequestConfig, isAxiosError } from 'axios'

import type { AppError } from '@/shared/error'

/** repository 가 쓰는 최소 인터페이스. 반환은 봉투를 벗긴 data(검증 전 unknown). */
export type Api = {
  get(url: string, config?: AxiosRequestConfig): Promise<unknown>
  post(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<unknown>
  put(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<unknown>
  patch(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<unknown>
  delete(url: string, config?: AxiosRequestConfig): Promise<unknown>
}

/** 업스트림별 봉투 규약. 구현: shared/axios/envelopes.ts */
export type Envelope = {
  /** 2xx 바디 → data. 업무 실패면 AppError(business) 를, 봉투 모양이 다르면 ZodError 를 던진다. */
  unwrap(body: unknown, status: number): unknown
  /** 4xx/5xx 바디 → 던질 에러. 업무 코드로 kind 를 정하고, 모르면 상태 코드로. */
  toError(status: number, body: unknown): AppError
}

type CreateAxiosOptions = {
  baseURL: string
  timeoutMs: number
  envelope: Envelope
  /** 요청 직전 검사(예: 브라우저 전용 클라이언트가 서버에서 불렸는지) */
  beforeRequest?: (config: AxiosRequestConfig) => void
  /**
   * 전송 방식. 기본은 'fetch' — 서버에서는 Next 가 계측하는 fetch 를 탄다.
   * 테스트에서 네트워크 없이 인터셉터만 시험할 때 바꾼다.
   */
  adapter?: AxiosRequestConfig['adapter']
}

export function createAxios({
  baseURL,
  timeoutMs,
  envelope,
  beforeRequest,
  adapter = 'fetch',
}: CreateAxiosOptions): Api {
  const instance = axios.create({
    baseURL,
    timeout: timeoutMs,
    headers: { accept: 'application/json' },
    adapter,
  })

  if (beforeRequest) {
    instance.interceptors.request.use((config) => {
      beforeRequest(config)
      return config
    })
  }

  instance.interceptors.response.use(
    (response) => {
      response.data = envelope.unwrap(response.data, response.status)
      return response
    },
    (error: unknown) => {
      if (isAxiosError<unknown>(error) && error.response) {
        throw envelope.toError(error.response.status, error.response.data)
      }
      throw error
    },
  )

  return {
    get: async (url, config) => (await instance.get<unknown>(url, config)).data,
    post: async (url, body, config) => (await instance.post<unknown>(url, body, config)).data,
    put: async (url, body, config) => (await instance.put<unknown>(url, body, config)).data,
    patch: async (url, body, config) => (await instance.patch<unknown>(url, body, config)).data,
    delete: async (url, config) => (await instance.delete<unknown>(url, config)).data,
  }
}

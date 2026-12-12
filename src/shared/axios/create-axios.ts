/**
 * axios 인스턴스를 만드는 곳은 이 파일뿐이다(eslint: axios.create 금지).
 * 업스트림은 카카오 Open API 하나다. 인스턴스는 둘:
 * - 브라우저: shared/axios/kakao-axios.ts — baseURL `/api/proxy/kakao`, 서버 프록시가 REST API 키를 붙인다.
 * - 서버: src/server/kakao-api.ts — 카카오 주소로 직접, 서버 env 의 키를 헤더로 붙인다(첫 페이지 서버 렌더용).
 *
 * 카카오 응답은 봉투가 없다. 성공이면 바디가 그대로 data({ meta, documents })이고, 모양 검증은 repository 의 zod 가 한다.
 * 실패 응답 { errorType, message } 는 응답 인터셉터가 AppError 로 바꾼다(code = errorType, kind = 상태 코드).
 * 응답이 없는 실패(시간 초과·연결 실패)는 AxiosError 그대로 던져 classifyError 가 timeout/network 로 분류한다.
 *
 * 인터셉터는 분류만 한다. 화면 표시·console, baseURL 을 보고 갈라지는 분기는 두지 않는다.
 */
import axios, { type AxiosRequestConfig, isAxiosError } from 'axios'
import { z } from 'zod'

import { AppError, kindFromStatus } from '@/shared/error'

/** repository 가 쓰는 최소 인터페이스. 반환은 응답 바디(검증 전 unknown). */
export type Api = {
  get(url: string, config?: AxiosRequestConfig): Promise<unknown>
}

type CreateAxiosOptions = {
  baseURL: string
  timeoutMs: number
  /** 모든 요청에 붙일 헤더(서버 인스턴스의 Authorization) */
  headers?: Record<string, string>
  /** 요청 직전 검사(예: 브라우저 전용 인스턴스가 서버에서 불렸는지) */
  beforeRequest?: (config: AxiosRequestConfig) => void
  /** 전송 방식. 기본 'fetch'. 테스트에서 네트워크 없이 인터셉터만 시험할 때 바꾼다. */
  adapter?: AxiosRequestConfig['adapter']
}

/** 카카오 에러 바디 (401 AccessDeniedError: 키 오류, 400 MissingParameter·InvalidArgument: 요청 오류) */
const kakaoErrorSchema = z.object({ errorType: z.string(), message: z.string().nullish() })

/** 4xx/5xx 응답 → AppError. 카카오 errorType 을 code 로 싣고 종류는 상태 코드로 정한다. */
function toKakaoError(status: number, body: unknown): AppError {
  const parsed = kakaoErrorSchema.safeParse(body)
  const code = parsed.success ? parsed.data.errorType : undefined
  return new AppError(`HTTP ${status}${code ? ` ${code}` : ''}`, {
    kind: kindFromStatus(status),
    status,
    code,
  })
}

export function createAxios({
  baseURL,
  timeoutMs,
  headers,
  beforeRequest,
  adapter = 'fetch',
}: CreateAxiosOptions): Api {
  const instance = axios.create({
    baseURL,
    timeout: timeoutMs,
    headers: { accept: 'application/json', ...headers },
    adapter,
  })

  if (beforeRequest) {
    instance.interceptors.request.use((config) => {
      beforeRequest(config)
      return config
    })
  }

  instance.interceptors.response.use(undefined, (error: unknown) => {
    if (isAxiosError<unknown>(error) && error.response) {
      throw toKakaoError(error.response.status, error.response.data)
    }
    throw error
  })

  return {
    get: async (url, config) => (await instance.get<unknown>(url, config)).data,
  }
}

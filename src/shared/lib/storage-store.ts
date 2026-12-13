import type { z } from 'zod'

import { logger } from '@/shared/log'

const log = logger.child('storage-store')

type Updater<T> = T | ((prev: T) => T)

export type StorageStore<T> = {
  /** 브라우저 저장값. 같은 값이면 같은 참조를 돌려준다(useSyncExternalStore 의 getSnapshot 조건). */
  get: () => T
  set: (next: Updater<T>) => void
  subscribe: (onChange: () => void) => () => void
  /** 저장값이 없거나 읽을 수 없을 때, 그리고 서버 렌더에서 쓰는 값 */
  readonly fallback: T
}

/**
 * 브라우저 저장소 한 키를 zod 로 검증하며 읽고 쓰는 외부 스토어.
 * - area: 'local'(기본, 브라우저를 다시 켜도 남는다) | 'session'(그 탭에서만, 새로고침해도 남는다)
 * - 다른 탭에서 바꾼 값도 storage 이벤트로 따라간다(localStorage).
 * - 저장값이 스키마와 다르면(이전 버전 데이터·손상) 버리고 fallback 으로 시작한다. 버린 사실은 키만 로그로 남긴다.
 * - 모듈을 불러오는 것만으로는 localStorage 를 건드리지 않는다(서버 렌더 안전). get/set 은 브라우저에서만 불린다.
 */
export function createStorageStore<T>({
  key,
  schema,
  fallback,
  area = 'local',
}: {
  key: string
  schema: z.ZodType<T>
  fallback: T
  area?: 'local' | 'session'
}): StorageStore<T> {
  const storage = () => (area === 'session' ? sessionStorage : localStorage)
  const listeners = new Set<() => void>()
  let cachedRaw: string | null | undefined
  let cachedValue = fallback

  const read = (): T => {
    const raw = storage().getItem(key)
    if (raw === cachedRaw) return cachedValue
    cachedRaw = raw
    cachedValue = parse(raw)
    return cachedValue
  }

  const parse = (raw: string | null): T => {
    if (raw === null) return fallback
    const parsed = schema.safeParse(parseJson(raw))
    if (parsed.success) return parsed.data
    log.warn('stored value discarded', { key })
    return fallback
  }

  const notify = () => listeners.forEach((listener) => listener())

  const onStorage = (event: StorageEvent) => {
    if (event.key === key) notify()
  }

  return {
    fallback,
    get: read,
    set(next) {
      const value = typeof next === 'function' ? (next as (prev: T) => T)(read()) : next
      storage().setItem(key, JSON.stringify(value))
      notify()
    },
    subscribe(onChange) {
      if (listeners.size === 0) addEventListener('storage', onStorage)
      listeners.add(onChange)
      return () => {
        listeners.delete(onChange)
        if (listeners.size === 0) removeEventListener('storage', onStorage)
      }
    },
  }
}

/** JSON 이 아니면 undefined — 스키마 검사에서 실패해 fallback 으로 버려진다 */
function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown
  } catch (error) {
    if (error instanceof SyntaxError) return undefined
    throw error
  }
}

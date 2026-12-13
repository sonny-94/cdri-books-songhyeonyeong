import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { createStorageStore } from './storage-store'

vi.mock('@/shared/log', () => ({ logger: { child: () => ({ warn: vi.fn() }) } }))

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => memory.set(k, v),
})
const sessionMemory = new Map<string, string>()
vi.stubGlobal('sessionStorage', {
  getItem: (k: string) => sessionMemory.get(k) ?? null,
  setItem: (k: string, v: string) => sessionMemory.set(k, v),
})
vi.stubGlobal('addEventListener', vi.fn())
vi.stubGlobal('removeEventListener', vi.fn())

const createStore = () =>
  createStorageStore({ key: 'test', schema: z.array(z.string()), fallback: [] as string[] })

beforeEach(() => {
  memory.clear()
  sessionMemory.clear()
})

describe('createStorageStore', () => {
  it('저장값이 없으면 fallback', () => {
    expect(createStore().get()).toEqual([])
  })

  it('쓴 값을 JSON 으로 저장하고 구독자에게 알린다', () => {
    const store = createStore()
    const onChange = vi.fn()
    store.subscribe(onChange)
    store.set(['a'])
    store.set((prev) => [...prev, 'b'])
    expect(memory.get('test')).toBe('["a","b"]')
    expect(store.get()).toEqual(['a', 'b'])
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('같은 저장값이면 같은 참조를 돌려준다', () => {
    const store = createStore()
    store.set(['a'])
    expect(store.get()).toBe(store.get())
  })

  it('스키마와 다르거나 JSON 이 아닌 저장값은 버리고 fallback', () => {
    memory.set('test', '{"not":"array"}')
    expect(createStore().get()).toEqual([])
    memory.set('test', 'not json')
    expect(createStore().get()).toEqual([])
  })

  it("area: 'session' 이면 sessionStorage 에 읽고 쓴다", () => {
    const store = createStorageStore({
      key: 'test',
      schema: z.string(),
      fallback: '/',
      area: 'session',
    })
    store.set('/?q=a')
    expect(sessionMemory.get('test')).toBe('"/?q=a"')
    expect(memory.has('test')).toBe(false)
    expect(store.get()).toBe('/?q=a')
  })
})

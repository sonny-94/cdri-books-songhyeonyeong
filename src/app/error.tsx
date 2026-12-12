'use client'

import { useEffect } from 'react'

import { classifyError } from '@/shared/error'
import { logError, logger } from '@/shared/log'

const log = logger.child('route-error')

/** 영역 경계가 받지 못한 에러의 마지막 화면. 대부분의 실패는 SectionErrorBoundary 에서 끝나야 한다. */
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const digest = error instanceof Error && 'digest' in error ? String(error.digest) : undefined
    logError(log, 'route failed', error, { digest })
  }, [error])

  return (
    <main role="alert" className="flex flex-col gap-3">
      <h1 className="text-xl font-bold">문제가 생겼습니다</h1>
      <p>{classifyError(error).message}</p>
      <button type="button" className="self-start rounded border px-3 py-1" onClick={() => retry()}>
        다시 시도
      </button>
    </main>
  )
}

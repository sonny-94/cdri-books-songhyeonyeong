'use client'

import { useEffect } from 'react'

import { classifyError } from '@/shared/error'
import { logError, logger } from '@/shared/log'
import { Button } from '@/shared/ui/Button'

const log = logger.child('route-error')

/** 영역 경계가 받지 못한 에러의 마지막 화면. 대부분의 실패는 SectionErrorBoundary 에서 끝나야 한다. */
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const digest = error instanceof Error && 'digest' in error ? String(error.digest) : undefined
    logError(log, 'route failed', error, { digest })
  }, [error])

  return (
    <main
      role="alert"
      className="content-container flex flex-col items-center gap-4 py-40 text-center"
    >
      <h1 className="typo-title2 text-fg-primary">문제가 생겼습니다</h1>
      <p className="typo-caption text-fg-secondary">{classifyError(error).message}</p>
      <Button variant="outline" size="sm" onClick={() => retry()}>
        다시 시도
      </Button>
    </main>
  )
}

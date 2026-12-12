'use client'

import { useQueryErrorResetBoundary } from '@tanstack/react-query'
import { catchError, type ErrorInfo } from 'next/error'
import { useEffect } from 'react'

import { classifyError } from '@/shared/error'
import { logError, logger } from '@/shared/log'
import { Button } from '@/shared/ui/Button'

const log = logger.child('section-error')

type Props = { title?: string }

/**
 * 화면의 한 영역만 실패 상태로 바꾸는 경계. 페이지 전체가 error.tsx 로 넘어가지 않게 한다.
 * Next 의 catchError 를 쓰므로 redirect()/notFound() 같은 프레임워크 신호는 가로채지 않는다.
 *
 * "다시 시도"는 TanStack Query 의 에러 상태를 먼저 지우고(reset) 영역을 다시 그린다(retry).
 * reset 없이 retry 만 하면 실패한 쿼리가 캐시의 에러를 그대로 다시 던진다.
 */
function Fallback({ title, error, retry }: Props & ErrorInfo) {
  const { reset } = useQueryErrorResetBoundary()
  const { message } = classifyError(error)

  useEffect(() => {
    // 서버 컴포넌트에서 온 에러는 운영 환경에서 메시지가 가려지고 digest 만 온다. 서버 로그와 digest 로 맞춘다.
    const digest = error instanceof Error && 'digest' in error ? String(error.digest) : undefined
    logError(log, 'section failed', error, { title, digest })
  }, [error, title])

  return (
    <section role="alert" className="flex flex-col items-center gap-3 py-30 text-center">
      {title ? <h2 className="typo-title3 text-fg-primary">{title}</h2> : null}
      <p className="typo-caption text-fg-secondary">{message}</p>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          reset()
          retry()
        }}
      >
        다시 시도
      </Button>
    </section>
  )
}

export const SectionErrorBoundary = catchError((props: Props, info: ErrorInfo) => (
  <Fallback {...props} {...info} />
))

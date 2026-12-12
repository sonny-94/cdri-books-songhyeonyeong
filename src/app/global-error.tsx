'use client'

/**
 * root layout 자체가 실패했을 때의 화면. 이때는 provider·CSS 가 없을 수 있어 의존성 없이 그린다.
 * 로그는 남기지 않는다 — 로거도 실패 원인일 수 있다. 서버 로그와 digest 로 추적한다.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ko">
      <body style={{ fontFamily: 'sans-serif', padding: 24 }}>
        <h1>서비스에 문제가 생겼습니다</h1>
        <button type="button" onClick={() => retry()}>
          다시 시도
        </button>
      </body>
    </html>
  )
}

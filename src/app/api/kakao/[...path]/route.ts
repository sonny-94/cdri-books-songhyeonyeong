import { forwardToKakao } from '@/server/kakao-proxy'

/**
 * 브라우저 전용 카카오 프록시. /api/kakao/<경로> → 카카오 Open API 의 <경로> 로 전달한다(키는 서버가 붙인다).
 * 예: /api/kakao/v3/search/book?query=… → {KAKAO_API_BASE_URL}/v3/search/book?query=…
 * 서버 렌더(app/page.tsx)는 이 경로를 쓰지 않고 카카오를 직접 부른다(server/kakao-api.ts).
 */
export async function GET(request: Request, { params }: RouteContext<'/api/kakao/[...path]'>) {
  const { path } = await params
  return forwardToKakao(request, `/${path.join('/')}`)
}

import { forwardToUpstream } from '@/server/upstream'

/**
 * 브라우저 전용 프록시. /api/proxy/<upstream>/<업스트림 경로> → 그 업스트림의 <업스트림 경로> 로 1:1 전달한다.
 * 예: /api/proxy/kakao/v3/search/book?query=… → {KAKAO_API_BASE_URL}/v3/search/book?query=…
 * 업스트림 키를 브라우저에 노출하지 않으려고 둔 경로다. 서버 컴포넌트는 이 경로를 쓰지 않는다. 허용 목록은 src/server/upstreams.ts.
 */
async function forwardToProxy(
  request: Request,
  { params }: RouteContext<'/api/proxy/[upstream]/[...path]'>,
) {
  const { upstream, path } = await params
  return forwardToUpstream(request, upstream, `/${path.join('/')}`)
}

export {
  forwardToProxy as DELETE,
  forwardToProxy as GET,
  forwardToProxy as PATCH,
  forwardToProxy as POST,
  forwardToProxy as PUT,
}

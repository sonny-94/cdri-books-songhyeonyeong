// e2e 용 가짜 카카오 책 검색 서버. 서버 렌더(app/page.tsx)와 프록시(route.ts)가 모두 KAKAO_API_BASE_URL 로 이곳을 부른다.
// 검색어마다 `<검색어> 1` ~ `<검색어> 25` 25권. 모양은 카카오 응답(meta, documents)을 따른다.
import http from 'node:http'

const PORT = Number(process.argv[2])
const TOTAL = 25

const bookDocument = (query, n) => ({
  title: `${query} ${n}`,
  contents: `${query} ${n} 소개`,
  url: `https://search.daum.net/search?w=bookpage&q=${n}`,
  isbn: `89000000${String(n).padStart(2, '0')} 97889000000${String(n).padStart(2, '0')}`,
  datetime: '2024-01-01T00:00:00.000+09:00',
  authors: ['무라카미 하루키'],
  publisher: '민음사',
  translators: [],
  price: 15000,
  sale_price: 13500,
  thumbnail: '',
  status: '정상판매',
})

http
  .createServer((request, response) => {
    const url = new URL(request.url, `http://localhost:${PORT}`)
    if (url.pathname !== '/v3/search/book') {
      response.writeHead(404).end()
      return
    }
    const query = url.searchParams.get('query') ?? ''
    const page = Number(url.searchParams.get('page') ?? 1)
    const size = Number(url.searchParams.get('size') ?? 10)
    const from = (page - 1) * size + 1
    const to = Math.min(page * size, TOTAL)
    const documents = []
    for (let n = from; n <= to; n++) documents.push(bookDocument(query, n))
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(
      JSON.stringify({
        meta: { total_count: TOTAL, pageable_count: TOTAL, is_end: to >= TOTAL },
        documents,
      }),
    )
  })
  .listen(PORT)

/**
 * 아키텍처 규칙이 "실제로 막는지"를 검사한다. 규칙을 고치다 실수로 풀리면 이 테스트가 깨진다.
 * (flat config 는 뒤 블록이 같은 규칙을 덮어써서, 블록 하나 추가로 금지가 조용히 사라질 수 있다.)
 *
 * 앞의 세 케이스는 실제 코드 리뷰에서 나온 "땜질" 패턴이다. 다시 들어오면 lint 가 막아야 한다.
 */
import { ESLint } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'

// 타입 정보가 필요한 규칙은 끈다 — 실제 파일이 없는 가상 경로를 검사하기 위해서.
const eslint = new ESLint({ overrideConfig: tseslint.configs.disableTypeChecked as never })

async function ruleIds(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? []).map((m) => m.ruleId ?? m.message)
}

type Case = { name: string; file: string; code: string; expected: string[] }

const MUST_FAIL: Case[] = [
  {
    name: 'views(클라이언트)가 server 를 import(서버 일은 app/page.tsx)',
    file: 'src/views/search/Bad.tsx',
    code: `'use client'\nimport { getServerKakaoApi } from '@/shared/axios/kakao-server-axios'\nexport function Bad() { void getServerKakaoApi; return null }`,
    expected: ['no-restricted-imports'],
  },
  {
    name: 'feature 가 다른 feature 를 import(조립은 views 에서)',
    file: 'src/features/browse-wishlist/BrowseWishlist.tsx',
    code: `import { WishlistToggle } from '@/features/toggle-wishlist'\nexport function BrowseWishlist() { void WishlistToggle; return null }`,
    expected: ['no-restricted-imports'],
  },
  {
    name: '서버가 요청 헤더로 자기 /api 주소를 만들어 호출',
    file: 'src/views/search/Bad.tsx',
    code: `import { headers } from 'next/headers'
export async function Bad() {
  const host = (await headers()).get('x-forwarded-host')
  const res = await fetch(\`https://\${host}/v3/search/book\`)
  return res.status
}`,
    expected: ['no-restricted-syntax', 'no-restricted-globals'],
  },
  {
    name: 'hydration 불일치를 history 상태 조작으로 덮음',
    file: 'src/features/search-books/hooks/use-bad.ts',
    code: `export function useBad() {
  window.history.replaceState({ ...window.history.state, __NA: undefined }, '')
}`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: 'page 에서 redirect import(redirect 는 src/proxy.ts 한 곳에서만)',
    file: 'src/app/search/page.tsx',
    code: `import { redirect } from 'next/navigation'
export default function Page() { redirect('/wishlist') }`,
    expected: ['no-restricted-imports'],
  },
  {
    name: '클라이언트 전용 렌더 게이트로 SSR 데이터 문제를 덮음(호출)',
    file: 'src/widgets/book-list/ui/BookList/Bad.tsx',
    code: `'use client'\nimport { useCanRenderQuery } from './gate'\nexport function Bad() { return useCanRenderQuery() ? 1 : null }`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '클라이언트 전용 렌더 게이트 hook 선언',
    file: 'src/shared/lib/use-is-client.ts',
    code: `export function useIsClient() { return true }`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[명명] 하는 일을 드러내지 않는 동사(load·handle·process 등)',
    file: 'src/shared/lib/bad.ts',
    code: `export async function loadBook() { return 1 }\nexport const handleData = () => 1\nexport function makeClient() { return 1 }`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[명명] 아무것도 말하지 않는 접미사(Data·Info·Util 등)',
    file: 'src/shared/lib/bad.ts',
    code: `export const bookData = 1\nexport function dateUtil() { return 1 }`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[땜질] History.prototype 패치',
    file: 'src/features/search-books/hooks/use-bad.ts',
    code: `const original = History.prototype.replaceState\nexport const x = original`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[땜질] Next 내부 식별자(__NEXT_DATA__, __PRIVATE_NEXTJS_*)',
    file: 'src/shared/lib/bad.ts',
    code: `declare const __PRIVATE_NEXTJS_INTERNALS: unknown\nexport const a = __PRIVATE_NEXTJS_INTERNALS\nexport const b = (globalThis as Record<string, unknown>)['__NEXT_DATA__']`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[땜질] 공용 코드의 서버/브라우저 분기(typeof window)',
    file: 'src/features/toggle-wishlist/model/bad.ts',
    code: `export const isBrowser = typeof window !== 'undefined'`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[땜질] 공용 코드의 서버/브라우저 분기(isServer)',
    file: 'src/widgets/book-list/model/bad.ts',
    code: `import { isServer } from '@tanstack/react-query'\nexport const x = isServer`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[땜질] setTimeout(fn, 0) 으로 순서 미루기',
    file: 'src/shared/lib/bad.ts',
    code: `export const later = (fn: () => void) => setTimeout(fn, 0)`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[땜질] 임의 지연(sleep)',
    file: 'src/shared/lib/bad.ts',
    code: `export const wait = () => new Promise((resolve) => setTimeout(resolve, 300))`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[땜질] 빈 catch(주석만 있어도)',
    file: 'src/shared/lib/bad.ts',
    code: `export function f(g: () => void) {\n  try {\n    g()\n  } catch {\n    // 무시\n  }\n}`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[땜질] .catch(() => {}) / .catch(() => null) 로 에러 삼키기',
    file: 'src/shared/lib/bad.ts',
    code: `export const a = (p: Promise<number>) => p.catch(() => {})\nexport const b = (p: Promise<number>) => p.catch(() => null)`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '[땜질] non-null 단언(!)',
    file: 'src/shared/lib/bad.ts',
    code: `export const first = (xs: string[]) => xs.find((x) => x)!.length`,
    expected: ['@typescript-eslint/no-non-null-assertion'],
  },
  {
    name: '[땜질] @ts-ignore',
    file: 'src/shared/lib/bad.ts',
    code: `// @ts-ignore\nexport const x: number = 'a'`,
    expected: ['@typescript-eslint/ban-ts-comment'],
  },
  {
    name: '한 .tsx 에 컴포넌트 둘',
    file: 'src/widgets/book-list/ui/BookList/BookList.tsx',
    code: `export function BookList() { return <Row /> }\nfunction Row() { return <li>row</li> }`,
    expected: ['react/no-multi-comp'],
  },
  {
    name: '.tsx 가 컴포넌트가 아닌 것을 export',
    file: 'src/widgets/book-list/ui/BookList/BookList.tsx',
    code: `export const PAGE_SIZE = 20\nexport function BookList() { return null }`,
    expected: ['react-refresh/only-export-components'],
  },
  {
    name: 'ui 컴포넌트 파일 이름과 export 이름이 다름',
    file: 'src/widgets/book-list/ui/BookList/BookList.tsx',
    code: `export function Board() { return null }`,
    expected: ['local/component-matches-file-name'],
  },
  {
    name: '.ts 파일 이름이 kebab-case 가 아님',
    file: 'src/shared/lib/formatDate.ts',
    code: `export const formatDate = (d: string) => d`,
    expected: ['check-file/filename-naming-convention'],
  },
  {
    name: 'ui 컴포넌트 파일 이름이 PascalCase 가 아님',
    file: 'src/widgets/book-list/ui/BookList/book-row.tsx',
    code: `export function BookRow() { return null }`,
    expected: ['check-file/filename-naming-convention'],
  },
  {
    name: '슬라이스 폴더 이름이 kebab-case 가 아님',
    file: 'src/features/toggleWishlist/model/x.ts',
    code: `export const x = 1`,
    expected: ['check-file/folder-naming-convention'],
  },
  {
    name: '접근성: 이미지 alt 없음, 클릭 가능한 div',
    file: 'src/widgets/book-list/ui/BookList/BookList.tsx',
    code: `export function BookList() { return <div onClick={() => 1}><img src="/a.png" /></div> }`,
    expected: [
      'jsx-a11y/alt-text',
      'jsx-a11y/click-events-have-key-events',
      'jsx-a11y/no-static-element-interactions',
    ],
  },
  {
    name: 'import 순서가 정렬되지 않음',
    file: 'src/shared/lib/bad.ts',
    code: `import { z } from 'zod'\nimport { useState } from 'react'\nexport const x = [z, useState]`,
    expected: ['simple-import-sort/imports'],
  },
  {
    name: 'view 가 axios 인스턴스를 직접 import(인스턴스는 entities/*/api 에서만)',
    file: 'src/views/search/Bad.tsx',
    code: `import { kakaoAxios } from '@/shared/axios/kakao-axios'\nexport function Bad() { void kakaoAxios; return null }`,
    expected: ['no-restricted-imports'],
  },
  {
    name: 'entity api 가 서버 카카오 인스턴스를 import(서버 인스턴스는 app 에서만)',
    file: 'src/entities/book/api/bad.ts',
    code: `import { getServerKakaoApi } from '@/shared/axios/kakao-server-axios'\nexport const x = getServerKakaoApi`,
    expected: ['no-restricted-imports'],
  },
  {
    name: 'axios 인스턴스를 entity api 층 밖(repository)에서 import',
    file: 'src/entities/wishlist/repository/bad.ts',
    code: `import { kakaoAxios } from '@/shared/axios/kakao-axios'\nexport const x = kakaoAxios`,
    expected: ['no-restricted-imports'],
  },
  {
    name: 'axios 인스턴스를 화면(widget)에서 import',
    file: 'src/widgets/book-list/ui/BookList/BookList.tsx',
    code: `import { kakaoAxios } from '@/shared/axios/kakao-axios'\nexport function BookList() { void kakaoAxios; return null }`,
    expected: ['no-restricted-imports'],
  },
  {
    name: 'axios 를 shared/axios 밖에서 직접 사용',
    file: 'src/entities/wishlist/repository/bad.ts',
    code: `import axios from 'axios'\nexport const get = () => axios.get('/v3/search/book')`,
    expected: ['no-restricted-imports'],
  },
  {
    name: 'axios 인스턴스를 createApiClient 밖에서 생성',
    file: 'src/shared/api/bad.ts',
    code: `import axios from 'axios'\nexport const api = axios.create({ baseURL: '/x' })`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: 'fetch 를 프록시 밖에서 직접 사용',
    file: 'src/entities/wishlist/repository/bad.ts',
    code: `export const get = () => fetch('/v3/search/book')`,
    expected: ['no-restricted-globals'],
  },
  {
    name: '아래 레이어가 위 레이어를 import',
    file: 'src/features/toggle-wishlist/hooks/use-bad.ts',
    code: `import { BookList } from '@/widgets/book-list'\nexport const x = BookList`,
    expected: ['no-restricted-imports'],
  },
  {
    name: '같은 레이어의 다른 슬라이스 import',
    file: 'src/features/toggle-wishlist/hooks/use-bad.ts',
    code: `import { SearchBar } from '@/features/search-books'\nexport const x = SearchBar`,
    expected: ['no-restricted-imports'],
  },
  {
    name: '슬라이스 내부 경로 직접 import',
    file: 'src/features/toggle-wishlist/hooks/use-bad.ts',
    code: `import { wishlistSchema } from '@/entities/wishlist/model/wishlist'\nexport const x = wishlistSchema`,
    expected: ['no-restricted-imports'],
  },
  {
    name: '상대 경로로 슬라이스 밖 탈출',
    file: 'src/features/toggle-wishlist/hooks/use-bad.ts',
    code: `import { wishlistSchema } from '../../../entities/wishlist/model/wishlist'\nexport const x = wishlistSchema`,
    expected: ['local/no-relative-outside-boundary'],
  },
  {
    name: "'use client' 파일이 서버 모듈 import",
    file: 'src/widgets/book-list/ui/BookList/Bad.tsx',
    code: `'use client'\nimport { getKakaoServerConfig } from '@/shared/axios/kakao-server-axios'\nexport const x = getKakaoServerConfig`,
    // widgets → 서버 인스턴스는 import 규칙에도 걸린다
    expected: ['local/no-server-import-in-client', 'no-restricted-imports'],
  },
  {
    name: "서버 전용 모듈(kakao-server-axios)에 import 'server-only' 누락",
    file: 'src/shared/axios/kakao-server-axios.ts',
    code: `export const x = 1`,
    expected: ['local/require-server-only'],
  },
  {
    name: 'Next 내부 구현 import',
    file: 'src/shared/lib/bad.ts',
    code: `import { x } from 'next/dist/client/components/router-reducer'\nexport const y = x`,
    expected: ['no-restricted-imports'],
  },
  {
    name: 'process.env 직접 읽기',
    file: 'src/shared/lib/bad.ts',
    code: `export const url = process.env.KAKAO_REST_API_KEY`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '이유 없는 eslint-disable',
    file: 'src/shared/lib/bad.ts',
    code: `// eslint-disable-next-line no-console\nconsole.log(1)`,
    expected: ['@eslint-community/eslint-comments/require-description'],
  },
  {
    name: 'useQuery 사용',
    file: 'src/features/toggle-wishlist/hooks/use-bad.ts',
    code: `import { useQuery } from '@tanstack/react-query'\nexport const x = useQuery`,
    expected: ['no-restricted-imports'],
  },
  {
    name: '[Pure UI] ui/ 컴포넌트가 서버 데이터를 직접 조회',
    file: 'src/widgets/book-list/ui/BookRow/BookRow.tsx',
    code: `'use client'\nimport { useSuspenseQuery } from '@tanstack/react-query'\nimport { bookQueries } from '@/entities/book'\nexport function BookRow() { const { data } = useSuspenseQuery(bookQueries.search({ query: 'a' })); return <ul>{data.length}</ul> }`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: "'use server' 사용",
    file: 'src/features/toggle-wishlist/model/bad.ts',
    code: `'use server'\nexport async function act() {}`,
    expected: ['no-restricted-syntax'],
  },
  {
    name: '특수 파일이 아닌 곳의 default export',
    file: 'src/shared/lib/bad.ts',
    code: `export default 1`,
    expected: ['no-restricted-syntax'],
  },
]

describe('아키텍처 규칙이 막아야 하는 코드', () => {
  it.each(MUST_FAIL)('$name', async ({ file, code, expected }) => {
    const ids = await ruleIds(file, code)
    for (const id of expected) expect(ids).toContain(id)
  })
})

describe('허용해야 하는 코드', () => {
  it('entity api 층은 axios 인스턴스를 import 한다', async () => {
    const ids = await ruleIds(
      'src/entities/book/api/book-api.ts',
      `import { kakaoAxios } from '@/shared/axios/kakao-axios'\nexport const bookApi = { search: () => kakaoAxios.get('/v3/search/book') }`,
    )
    expect(ids).toEqual([])
  })

  it('kakao-server-axios.ts 는 process.env 를 읽는다', async () => {
    const ids = await ruleIds(
      'src/shared/axios/kakao-server-axios.ts',
      `import 'server-only'\nexport const e = process.env`,
    )
    expect(ids).toEqual([])
  })

  it('환경 경계 파일은 typeof window / isServer 를 쓸 수 있다', async () => {
    const ids = await ruleIds(
      'src/shared/log/index.ts',
      `const isServer = typeof window === 'undefined'\nexport const x = isServer`,
    )
    expect(ids).toEqual([])
  })

  it('정해진 시간 뒤 실행(지연 값 있음)과 처리하는 catch 는 허용', async () => {
    const ids = await ruleIds(
      'src/shared/lib/ok.ts',
      `export const close = (fn: () => void) => setTimeout(fn, 4000)\nexport const safe = (p: Promise<number>, log: (e: unknown) => void) => p.catch((error: unknown) => log(error))`,
    )
    expect(ids).toEqual([])
  })

  it('[명명] 동작 + 대상 + 실패 동작을 드러내는 이름은 허용', async () => {
    const ids = await ruleIds(
      'src/shared/lib/ok.ts',
      `export const getBookOrNotFound = () => 1\nexport function parseSearchBar() { return 1 }\nexport const createQueryClient = () => 1\nexport const isEnd = true`,
    )
    expect(ids).toEqual([])
  })

  it('[Pure UI] 슬라이스 루트 container 는 조회하고, ui/ 는 props·자기 상태만 쓴다', async () => {
    expect(
      await ruleIds(
        'src/widgets/book-list/BookList.tsx',
        `'use client'\nimport { useSuspenseQuery } from '@tanstack/react-query'\n\nimport { bookQueries } from '@/entities/book'\nexport function BookList() { const { data } = useSuspenseQuery(bookQueries.search({ query: 'a' })); return <ul>{data.length}</ul> }`,
      ),
    ).toEqual([])
    expect(
      await ruleIds(
        'src/widgets/book-list/ui/BookRow/BookRow.tsx',
        `'use client'\nimport { useState } from 'react'\n\nimport type { Book } from '@/entities/book'\nexport function BookRow({ books, onSelect }: { books: Book[]; onSelect: (isbn: string) => void }) { const [open, setOpen] = useState(false); return <button type="button" onClick={() => { setOpen(!open); onSelect(books[0]?.isbn ?? '') }}>{books.length}</button> }`,
      ),
    ).toEqual([])
  })

  it('app/page.tsx 는 서버 카카오 인스턴스를 import 할 수 있다', async () => {
    const ids = await ruleIds(
      'src/app/search/page.tsx',
      `import { getServerKakaoApi } from '@/shared/axios/kakao-server-axios'\nexport default function Page() { void getServerKakaoApi; return null }`,
    )
    expect(ids).toEqual([])
  })

  it('page.tsx 는 default export', async () => {
    const ids = await ruleIds(
      'src/app/search/page.tsx',
      `export default function Page() { return null }`,
    )
    expect(ids).toEqual([])
  })
})

/**
 * 타입 정보가 필요한 규칙은 실제 프로젝트 파일 경로에 위반 코드를 넣어 검사한다(projectService 가 그 파일의 타입을 만든다).
 * 경로의 파일 내용은 바뀌지 않는다 — lintText 는 넘긴 코드만 검사한다.
 */
const typedEslint = new ESLint()
async function typedRuleIds(code: string) {
  const [result] = await typedEslint.lintText(code, {
    filePath: 'src/shared/error/classify-error.ts',
  })
  return (result?.messages ?? []).map((m) => m.ruleId ?? m.message)
}

describe('타입 정보가 필요한 규칙', () => {
  it('switch 가 union 의 경우를 빠뜨림', async () => {
    const ids = await typedRuleIds(
      `type Kind = 'a' | 'b' | 'c'\nexport function label(kind: Kind) {\n  switch (kind) {\n    case 'a':\n      return 1\n    case 'b':\n      return 2\n  }\n}`,
    )
    expect(ids).toContain('@typescript-eslint/switch-exhaustiveness-check')
  })

  it('처리하지 않은 promise, promise 를 기대하지 않는 곳에 async 함수', async () => {
    const ids = await typedRuleIds(
      `const load = async () => 1\nexport function run() {\n  load()\n  ;[1].forEach(async () => {\n    await load()\n  })\n  if (load()) return\n}`,
    )
    expect(ids).toContain('@typescript-eslint/no-floating-promises')
    expect(ids).toContain('@typescript-eslint/no-misused-promises')
  })
})

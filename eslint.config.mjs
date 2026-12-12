// ESLint 설정 — 이 파일이 아키텍처 규칙의 "기계" 쪽이다. 사람용 설명은 docs/architecture.md, docs/rules.md.
//
// 주의: flat config 에서는 같은 규칙(no-restricted-imports, no-restricted-syntax)을 뒤 블록이 덮어쓴다.
// 그래서 파일 묶음마다 "그 파일에 걸릴 전체 목록"을 함수로 계산해 한 번에 넣는다.
// 블록을 추가해 규칙을 덧붙이면 앞 블록의 금지가 조용히 사라진다 — tests/eslint-rules.test.ts 가 이를 잡는다.
import fs from 'node:fs'
import path from 'node:path'

import comments from '@eslint-community/eslint-plugin-eslint-comments/configs'
import nextPlugin from '@next/eslint-plugin-next'
import { defineConfig, globalIgnores } from 'eslint/config'
import checkFile from 'eslint-plugin-check-file'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import simpleImportSort from 'eslint-plugin-simple-import-sort'
import tseslint from 'typescript-eslint'

import local from './eslint/local-plugin.mjs'

const SRC = path.join(import.meta.dirname, 'src')

// 위에서 아래로만 import 한다. server 는 별도 규칙(아래 ALLOWED 참고).
const LAYERS = ['app', 'views', 'widgets', 'features', 'entities', 'shared']
const SLICED = ['views', 'widgets', 'features', 'entities']
const ALLOWED = {
  app: ['views', 'shared', 'server'],
  views: ['widgets', 'features', 'entities', 'shared', 'server'],
  widgets: ['features', 'entities', 'shared'],
  features: ['entities', 'shared'],
  entities: ['shared'],
  shared: [],
  server: ['shared'],
}
const ALL = [...LAYERS, 'server']

/** 실제 폴더를 읽어 슬라이스 목록을 만든다. 슬라이스를 추가하면 규칙이 자동으로 따라온다. */
function slicesOf(layer) {
  const dir = path.join(SRC, layer)
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
}

const MSG = {
  upper:
    '레이어는 위에서 아래로만 import 한다(app → views → widgets → features → entities → shared). docs/architecture.md §레이어',
  sibling:
    '같은 레이어의 다른 슬라이스는 import 하지 않는다. 둘 다 쓰는 것은 아래 레이어로 내리거나 위 레이어에서 조합한다.',
  deep: '슬라이스는 barrel(index.ts)로만 import 한다. 내부 파일 경로에 기대면 슬라이스 내부를 고칠 때 바깥이 깨진다.',
  nextInternal:
    'Next 내부 구현(next/dist)에 기대지 않는다. 공개 API 로 해결하고, 불가능하면 docs/rules.md §우회 절차를 따른다.',
  plainQuery:
    'useQuery 대신 useSuspenseQuery 를 쓴다. 로딩·에러는 Suspense 와 SectionErrorBoundary 가 맡는다.',
  axios:
    'axios 는 shared/axios(인스턴스·인터셉터)와 shared/error(분류)에서만 import 한다. 호출은 entities/<domain>/api 가 도메인 인스턴스(shared/axios/<name>-axios)로 한다.',
  axiosInstance:
    'axios 인스턴스(shared/axios/<name>-axios)는 entities/<domain>/api 에서만 import 한다. 그 밖에서는 repository·queries 를 쓴다(api → repository → queries).',
  authDomainOnServer:
    '인증 API 도메인(브라우저 전용)은 서버 코드(app·views·src/server)에서 import 하지 않는다 — 서버 prefetch 금지. 그 화면은 클라이언트에서 처음 받는다(next/dynamic ssr:false, docs/data-flow.md §3).',
  redirect:
    'redirect 는 src/proxy.ts 한 곳에서만 한다. 같은 redirect 를 page 와 proxy 에 중복해 두면 한쪽은 죽은 코드가 된다.',
}

/**
 * 인증 API 도메인 entity: api/ 파일이 auth 인스턴스(shared/axios/auth-axios)를 쓰는 entity. 폴더를 읽어 자동으로 찾는다.
 * 인증 인스턴스를 더 만들면(예: billing-axios 가 인증 API) AUTH_AXIOS 에 추가한다.
 */
const AUTH_AXIOS = ['kakao-axios']
function authEntities() {
  return slicesOf('entities').filter((slice) => {
    const apiDir = path.join(SRC, 'entities', slice, 'api')
    if (!fs.existsSync(apiDir)) return false
    return fs
      .readdirSync(apiDir)
      .some((file) =>
        AUTH_AXIOS.some((name) =>
          fs.readFileSync(path.join(apiDir, file), 'utf8').includes(`@/shared/axios/${name}`),
        ),
      )
  })
}
const AUTH_ENTITIES = authEntities()
const SERVER_SIDE_LAYERS = ['app', 'views', 'server']

/** 아직 폴더가 없는 슬라이스(새로 만드는 중인 파일)용 표식 — 같은 레이어의 어떤 슬라이스도 import 하지 않는다. */
const ANY_SLICE = Symbol('any-slice')

function restrictedImports(
  layer,
  slice,
  { allowAxios = false, allowInstances = false, extraAllowed = [] } = {},
) {
  const denied = ALL.filter(
    (l) => l !== layer && !ALLOWED[layer].includes(l) && !extraAllowed.includes(l),
  )
  const patterns = []
  if (SERVER_SIDE_LAYERS.includes(layer) && AUTH_ENTITIES.length) {
    patterns.push({
      regex: `^@/entities/(${AUTH_ENTITIES.join('|')})(/|$)`,
      message: MSG.authDomainOnServer,
    })
  }
  if (!allowInstances) {
    patterns.push({
      regex: '^@/shared/axios/(?!create-axios$)[a-z0-9-]+-axios$',
      message: MSG.axiosInstance,
    })
  }
  patterns.push(
    { regex: '^next/dist(/|$)', message: MSG.nextInternal },
    { regex: '^@/(views|widgets|features|entities)/[^/]+/.+', message: MSG.deep },
  )
  if (denied.length) patterns.push({ regex: `^@/(${denied.join('|')})(/|$)`, message: MSG.upper })
  if (slice === ANY_SLICE) patterns.push({ regex: `^@/${layer}/`, message: MSG.sibling })
  else if (slice) patterns.push({ regex: `^@/${layer}/(?!${slice}(/|$))`, message: MSG.sibling })
  return [
    'error',
    {
      paths: [
        {
          name: '@tanstack/react-query',
          importNames: ['useQuery', 'useInfiniteQuery'],
          message: MSG.plainQuery,
        },
        {
          name: 'next/navigation',
          importNames: ['redirect', 'permanentRedirect'],
          message: MSG.redirect,
        },
        ...(allowAxios ? [] : [{ name: 'axios', message: MSG.axios }]),
      ],
      patterns,
    },
  ]
}

const SYNTAX = {
  useServer: {
    selector: "ExpressionStatement[directive='use server']",
    message:
      "Server Function('use server')은 쓰지 않는다. 데이터 변경은 entities 의 api → 업스트림 API 로 한다.",
  },
  useClientInView: {
    selector: "ExpressionStatement[directive='use client']",
    message:
      'views 는 서버 컴포넌트다. 상호작용은 widgets/features 의 클라이언트 컴포넌트로 내린다.',
  },
  defaultExport: {
    selector: 'ExportDefaultDeclaration',
    message:
      'named export 만 쓴다(검색·리팩터링이 쉽다). Next 특수 파일(page, layout, error 등)만 예외.',
  },
  // process.env.X(NODE_ENV 제외)와 process.env 통째 사용을 둘 다 막는다. NODE_ENV 는 Next 가 빌드 때 치환하는 값이라 허용.
  processEnv: {
    selector:
      "MemberExpression[object.object.name='process'][object.property.name='env'][property.name!='NODE_ENV']",
    message: 'process.env 는 src/server/env.ts 에서만 읽는다(zod 로 검증된 값만 쓰기 위해서).',
  },
  processEnvWhole: {
    selector:
      ":not(MemberExpression) > MemberExpression[object.name='process'][property.name='env']",
    message: 'process.env 는 src/server/env.ts 에서만 읽는다(zod 로 검증된 값만 쓰기 위해서).',
  },
  forwardedHeader: {
    selector: 'Literal[value=/^x-forwarded-/i]',
    message:
      '요청 헤더(x-forwarded-*)로 URL 을 만들지 않는다. 위조 가능한 값이라 SSRF 가 된다. 업스트림 주소는 server/env 에서 온다.',
  },
  windowHistory: {
    selector: "MemberExpression[object.name=/^(window|globalThis|self)$/][property.name='history']",
    message:
      'history API 를 직접 만지지 않는다. URL 상태는 nuqs(useQueryState)로, 이동은 next/link·useRouter 로 한다.',
  },
  // "클라이언트에서만 그리기" 게이트로 SSR 문제(서버 렌더 중 브라우저 경로 호출, hydration 불일치)를 덮지 않는다.
  renderGateCall: {
    selector:
      'CallExpression[callee.name=/^use(IsClient|IsMounted|Mounted|HasMounted|IsHydrated|Hydrated|IsBrowser|CanRender[A-Za-z]*)$/]',
    message:
      '클라이언트 전용 렌더 게이트(useIsClient·useCanRenderQuery 등)로 SSR 문제를 덮지 않는다. 데이터는 view 가 서버에서 prefetch 하고 클라이언트는 useSuspenseQuery 로 읽는다(docs/data-flow.md §5 새 화면).',
  },
  renderGateDeclare: {
    selector:
      ':matches(FunctionDeclaration, VariableDeclarator)[id.name=/^use(IsClient|IsMounted|Mounted|HasMounted|IsHydrated|Hydrated|IsBrowser|CanRender[A-Za-z]*)$/]',
    message:
      '클라이언트 전용 렌더 게이트 hook 을 만들지 않는다. 서버 렌더와 클라이언트 렌더가 같은 데이터를 보도록 prefetch → HydrationBoundary 로 고친다.',
  },
  // ── 땜질 신호 (docs/rules.md §2) ──
  historyPrototype: {
    selector: "MemberExpression[object.name='History'][property.name='prototype']",
    message: 'History.prototype 을 건드리지 않는다. URL 상태는 nuqs, 이동은 next/link·useRouter.',
  },
  nextInternalIdentifier: {
    selector: 'Identifier[name=/^(__NEXT|__PRIVATE_NEXTJS|__next)/]',
    message: 'Next 내부 식별자(__NEXT*, __PRIVATE_NEXTJS*)에 기대지 않는다. 공개 API 로 해결한다.',
  },
  nextInternalKey: {
    selector: 'Literal[value=/^(__NEXT|__PRIVATE_NEXTJS|__next)/]',
    message: "Next 내부 식별자를 문자열 키로 접근하지 않는다(window['__NEXT_DATA__'] 등).",
  },
  zeroDelay: {
    selector:
      'CallExpression[callee.name=/^(setTimeout|setInterval)$/]:matches([arguments.length=1], [arguments.1.value=0])',
    message:
      'setTimeout(fn) / setTimeout(fn, 0) 으로 실행 순서를 미뤄 경쟁을 피하지 않는다. 기다려야 할 것(상태·promise·이벤트)을 직접 기다린다.',
  },
  sleepPromise: {
    selector: "NewExpression[callee.name='Promise'] CallExpression[callee.name='setTimeout']",
    message:
      '임의 지연(sleep)으로 타이밍 문제를 덮지 않는다. 기다려야 할 조건을 직접 기다린다(src 밖 테스트·스크립트는 예외).',
  },
  queueMicrotask: {
    selector: "CallExpression[callee.name='queueMicrotask']",
    message: 'queueMicrotask 로 실행 순서를 미뤄 경쟁을 피하지 않는다.',
  },
  emptyCatch: {
    selector: 'CatchClause > BlockStatement[body.length=0]',
    message:
      '빈 catch 로 에러를 삼키지 않는다(주석만 있어도 마찬가지). 처리하거나(logError, 분류 후 대체 값) 던진다.',
  },
  swallowingCatchCallback: {
    selector:
      "CallExpression[callee.property.name='catch'] > :matches(ArrowFunctionExpression, FunctionExpression)[body.type='BlockStatement'][body.body.length=0]",
    message: '.catch(() => {}) 로 에러를 삼키지 않는다. logError 로 남기거나 호출자에게 전달한다.',
  },
  swallowingCatchValue: {
    selector:
      "CallExpression[callee.property.name='catch'] > ArrowFunctionExpression:matches([body.type='Literal'][body.raw='null'], [body.type='Identifier'][body.name='undefined'])",
    message: '.catch(() => null / undefined) 로 실패를 값 없음으로 바꿔 숨기지 않는다.',
  },
  envBranch: {
    selector:
      ":matches(UnaryExpression[operator='typeof'][argument.name=/^(window|document)$/], ImportSpecifier[imported.name='isServer'])",
    message:
      '공용 코드(widgets·features·entities·shared)에서 서버/브라우저 분기(typeof window, isServer)를 하지 않는다. 서버 일은 src/server·view, 브라우저 일은 클라이언트 컴포넌트·effect 로 나눈다. 환경 경계 파일 3곳만 예외(eslint.config.mjs ENV_BOUNDARY_FILES).',
  },
  // 명명 규칙(docs/conventions.md §5): 함수 이름은 하는 일을 드러내는 동사 + 대상. 모호한 동사·접미사는 쓰지 않는다.
  vagueVerbName: {
    selector:
      ':matches(FunctionDeclaration, VariableDeclarator)[id.name=/^(load|handle|process|manage|do|perform|execute|run|make)([A-Z0-9]|$)/]',
    message:
      '이름이 하는 일을 드러내지 않는다(load·handle·process·manage·do·perform·execute·run·make). get/fetch/parse/create/validate/toggle 처럼 실제 동작 + 대상으로, 실패 동작은 OrThrow/OrNotFound/OrNull 로 적는다(docs/conventions.md §5).',
  },
  vagueSuffixName: {
    selector:
      ':matches(FunctionDeclaration, VariableDeclarator)[id.name=/(Data|Info|Helper|Helpers|Util|Utils|Manager|Stuff|Temp|Tmp)$/]',
    message:
      '이름 끝의 Data·Info·Helper·Util·Manager 는 아무것도 말하지 않는다. 무엇인지(book, searchParams, errorFields)로 짓는다(docs/conventions.md §5).',
  },
  // Pure UI(docs/architecture.md §Pure UI): ui/ 컴포넌트는 props 만 받는다. 앱 상태(서버 데이터·mutation)는 슬라이스 루트 container 가 읽는다.
  pureUiQueryHook: {
    selector:
      'ImportSpecifier[imported.name=/^use(Suspense)?(Query|Queries|InfiniteQuery|Mutation)$/]',
    message:
      'ui/ 컴포넌트는 props 만 받는다. 조회·mutation 은 슬라이스 루트의 container(widgets/<name>/<Name>.tsx, features/<name>/<Name>.tsx)에서 하고 결과를 props 로, 사용자 행동은 콜백 props 로 넘긴다(docs/architecture.md §Pure UI).',
  },
  pureUiEntityData: {
    selector:
      ':matches(ImportSpecifier[imported.name=/(Queries|Keys|Api|Repository)$/], ImportDeclaration[source.value=/[\\/](queries|api|repository)([\\/]|$)/])',
    message:
      'ui/ 컴포넌트는 entity 의 queries·keys·api·repository 를 모른다. 데이터는 container 가 읽어 props 로 넘긴다(docs/architecture.md §Pure UI).',
  },
  axiosCreate: {
    selector: "CallExpression[callee.object.name='axios'][callee.property.name='create']",
    message:
      'axios 인스턴스는 shared/axios/create-axios.ts 의 createAxios 로만 만든다. 봉투 처리·타임아웃이 한 곳에 있어야 한다.',
  },
  nextGlobals: {
    selector:
      'MemberExpression[object.name=/^(window|globalThis|self)$/][property.name=/^(next$|__next|__NEXT)/]',
    message: 'Next 내부 전역(window.next, __NEXT_DATA__ 등)에 기대지 않는다.',
  },
}

function restrictedSyntax({
  defaultExport = false,
  processEnv = false,
  useClient = true,
  axiosCreate = false,
  envBranch = false,
  pureUi = false,
} = {}) {
  const list = [
    SYNTAX.vagueVerbName,
    SYNTAX.vagueSuffixName,
    SYNTAX.historyPrototype,
    SYNTAX.nextInternalIdentifier,
    SYNTAX.nextInternalKey,
    SYNTAX.zeroDelay,
    SYNTAX.sleepPromise,
    SYNTAX.queueMicrotask,
    SYNTAX.emptyCatch,
    SYNTAX.swallowingCatchCallback,
    SYNTAX.swallowingCatchValue,
    SYNTAX.useServer,
    SYNTAX.forwardedHeader,
    SYNTAX.windowHistory,
    SYNTAX.nextGlobals,
    SYNTAX.renderGateCall,
    SYNTAX.renderGateDeclare,
  ]
  if (!axiosCreate) list.push(SYNTAX.axiosCreate)
  if (envBranch) list.push(SYNTAX.envBranch)
  if (pureUi) list.push(SYNTAX.pureUiQueryHook, SYNTAX.pureUiEntityData)
  if (!defaultExport) list.push(SYNTAX.defaultExport)
  if (!processEnv) list.push(SYNTAX.processEnv, SYNTAX.processEnvWhole)
  if (!useClient) list.push(SYNTAX.useClientInView)
  return ['error', ...list]
}

// 레이어·슬라이스별 블록
// 서버/브라우저 분기를 금지하는 레이어(공용 코드). app·views·server 는 실행 환경이 정해져 있어 해당 없다.
const ENV_NEUTRAL_LAYERS = ['widgets', 'features', 'entities', 'shared']
// 설계상 환경 경계인 파일. 여기만 typeof window / isServer 를 쓴다. 늘리려면 docs/rules.md 에 이유를 적는다.
const ENV_BOUNDARY_FILES = [
  'src/shared/axios/kakao-axios.ts', // 서버 렌더 중 브라우저 전용 인스턴스 오용을 에러로 멈춤(주소 분기 아님)
  'src/shared/log/index.ts', // 서버는 JSON 한 줄, 브라우저는 console
  'src/shared/query/query-client.ts', // 서버는 요청마다, 브라우저는 탭마다 QueryClient
]

const layerBlocks = ALL.flatMap((layer) => {
  const syntax = restrictedSyntax({
    useClient: layer !== 'views',
    envBranch: ENV_NEUTRAL_LAYERS.includes(layer),
  })
  if (!SLICED.includes(layer)) {
    return [
      {
        name: `layer/${layer}`,
        files: [`src/${layer}/**/*.{ts,tsx}`],
        rules: {
          'no-restricted-imports': restrictedImports(layer),
          'no-restricted-syntax': syntax,
        },
      },
    ]
  }
  // 슬라이스 공통 블록: 폴더가 아직 없는 슬라이스(새 파일)에도 레이어 규칙이 먼저 걸리게 한다.
  // 실제 슬라이스 블록이 뒤에서 자기 슬라이스 import 를 허용하는 규칙으로 덮어쓴다.
  const fallback = [
    {
      name: `layer/${layer}/*`,
      files: [`src/${layer}/*/**/*.{ts,tsx}`],
      rules: {
        'no-restricted-imports': restrictedImports(layer, ANY_SLICE),
        'no-restricted-syntax': syntax,
      },
    },
    ...(layer === 'entities'
      ? [
          {
            name: 'layer/entities/*/api',
            files: ['src/entities/*/api/**/*.ts'],
            rules: {
              'no-restricted-imports': restrictedImports(layer, ANY_SLICE, {
                allowInstances: true,
              }),
            },
          },
        ]
      : []),
  ]
  return [
    ...fallback,
    ...slicesOf(layer).flatMap((slice) => [
      {
        name: `layer/${layer}/${slice}`,
        files: [`src/${layer}/${slice}/**/*.{ts,tsx}`],
        rules: {
          'no-restricted-imports': restrictedImports(layer, slice),
          'no-restricted-syntax': syntax,
        },
      },
      // entity 의 api 층만 axios 인스턴스를 import 한다
      ...(layer === 'entities'
        ? [
            {
              name: `layer/entities/${slice}/api`,
              files: [`src/entities/${slice}/api/**/*.ts`],
              rules: {
                'no-restricted-imports': restrictedImports(layer, slice, { allowInstances: true }),
              },
            },
          ]
        : []),
    ]),
  ]
})

// Next 라우트 파일이 컴포넌트와 함께 export 해도 되는 이름(react-refresh 예외)
const NEXT_ROUTE_EXPORTS = [
  'metadata',
  'generateMetadata',
  'viewport',
  'generateViewport',
  'generateStaticParams',
  'dynamic',
  'revalidate',
  'fetchCache',
  'runtime',
  'preferredRegion',
  'maxDuration',
]

const NEXT_SPECIAL_FILES = '{page,layout,template,error,global-error,not-found,loading,default}'

export default defineConfig([
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'playwright-report/**',
    'test-results/**',
    'tests/fixtures/**',
  ]),
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  { files: ['**/*.{js,mjs}'], extends: [tseslint.configs.disableTypeChecked] },
  reactHooks.configs.flat.recommended,
  nextPlugin.configs['core-web-vitals'],
  comments.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    name: 'base',
    plugins: { local, 'simple-import-sort': simpleImportSort },
    rules: {
      // 우회 주석은 이유가 있어야 한다. 이유 + 이슈 링크 형식은 scripts/check-workarounds.mjs 가 검사한다.
      '@eslint-community/eslint-comments/require-description': ['error', { ignore: [] }],
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      '@eslint-community/eslint-comments/no-unused-disable': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-expect-error': 'allow-with-description',
          minimumDescriptionLength: 10,
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      // non-null 단언(!)은 "여기는 null 이 아닐 것"이라는 추측을 컴파일러에 강요한다. 좁히기(if, ??, zod)로 증명한다.
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-console': 'error',
      eqeqeq: ['error', 'always'],
      // import 정렬은 이 규칙 하나가 맡는다(prettier 에는 정렬 플러그인을 두지 않는다). eslint --fix 로 고쳐진다.
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
    },
  },
  {
    // 타입 정보가 필요한 규칙(.mjs 에는 타입 정보가 없다). no-floating-promises·no-misused-promises 는 recommendedTypeChecked 에 있다.
    name: 'typed',
    files: ['**/*.{ts,tsx}'],
    rules: {
      // union·enum 을 switch 로 나눌 때 빠진 경우를 잡는다. default 로 뭉개지 않는다.
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: false, requireDefaultForNonUnion: true },
      ],
    },
  },
  {
    name: 'components',
    files: ['src/**/*.tsx'],
    plugins: { react, 'react-refresh': reactRefresh },
    // version 'detect' 는 ESLint 10 에서 없어진 API(context.getFilename)를 써서 깨진다. package.json 의 react 메이저와 맞춘다.
    settings: { react: { version: '19' } },
    rules: {
      // 파일 하나에 컴포넌트 하나. 보조 컴포넌트도 같은 폴더의 별도 파일로 둔다(docs/conventions.md).
      'react/no-multi-comp': ['error', { ignoreStateless: false }],
      // .tsx 는 컴포넌트만 export 한다. 상수·훅·함수는 .ts 파일로(Fast Refresh 가 상태를 잃지 않게).
      // catchError(next/error)는 컴포넌트를 돌려주는 HOC 다.
      'react-refresh/only-export-components': [
        'error',
        { allowExportNames: NEXT_ROUTE_EXPORTS, extraHOCs: ['catchError'] },
      ],
      // ui/·views/·슬라이스 루트 container 의 컴포넌트 파일 이름은 export 하는 컴포넌트 이름과 같다(ui/BookItem/BookItem.tsx → BookItem).
      'local/component-matches-file-name': 'error',
    },
  },
  {
    name: 'file-names',
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'check-file': checkFile },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        {
          'src/**/ui/**/*.tsx': 'PASCAL_CASE',
          'src/{widgets,features}/*/*.tsx': 'PASCAL_CASE',
          'src/views/**/*.tsx': 'PASCAL_CASE',
          'src/app/**/*.tsx': 'KEBAB_CASE',
          'src/**/*.ts': 'KEBAB_CASE',
        },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': [
        'error',
        {
          // 슬라이스 폴더는 kebab-case. ui/ 아래 컴포넌트 폴더(PascalCase)는 scripts/check-structure.mjs 가 본다.
          'src/{views,widgets,features,entities}/*/': 'KEBAB_CASE',
          'src/app/**/': 'NEXT_JS_APP_ROUTER_CASE',
        },
      ],
    },
  },
  {
    name: 'src',
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'local/no-relative-outside-boundary': 'error',
      'local/no-server-import-in-client': 'error',
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message:
            'fetch 는 src/server/upstream.ts(프록시 전달)에서만 쓴다. 데이터 호출은 entities/<domain>/api 가 도메인 인스턴스(shared/axios)로 한다.',
        },
        { name: 'history', message: SYNTAX.windowHistory.message },
      ],
      'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }],
    },
  },
  ...layerBlocks,
  {
    // ui/ 는 props 만 받는 표시 컴포넌트(views 에는 ui/ 가 없다). 레이어 블록의 syntax 목록에 Pure UI 금지를 더한다.
    name: 'pure-ui',
    files: ['src/{widgets,features,entities,shared}/**/ui/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': restrictedSyntax({ envBranch: true, pureUi: true }) },
  },
  {
    name: 'server/require-server-only',
    files: ['src/server/**/*.ts'],
    rules: { 'local/require-server-only': 'error' },
  },
  {
    name: 'exceptions/next-special-files',
    files: [`src/app/**/${NEXT_SPECIAL_FILES}.tsx`],
    rules: { 'no-restricted-syntax': restrictedSyntax({ defaultExport: true }) },
  },
  {
    // 작고 읽기 전용인 화면은 page.tsx 에서 바로 그려도 된다 — entity(barrel)의 queries 를 import 할 수 있다.
    // widgets·features 는 여전히 금지(상호작용이 생기면 views 로 분리). 인증 도메인 entity 금지도 그대로.
    name: 'exceptions/page-reads-entities',
    files: ['src/app/**/page.tsx'],
    rules: {
      'no-restricted-imports': restrictedImports('app', undefined, { extraAllowed: ['entities'] }),
    },
  },
  {
    name: 'exceptions/env',
    files: ['src/server/env.ts'],
    rules: { 'no-restricted-syntax': restrictedSyntax({ processEnv: true }) },
  },
  {
    name: 'exceptions/axios-owners',
    files: ['src/shared/axios/**/*.ts', 'src/shared/error/**/*.ts'],
    rules: {
      'no-restricted-imports': restrictedImports('shared', undefined, {
        allowAxios: true,
        allowInstances: true,
      }),
    },
  },
  {
    name: 'exceptions/env-boundary',
    files: ENV_BOUNDARY_FILES,
    rules: { 'no-restricted-syntax': restrictedSyntax() },
  },
  {
    name: 'exceptions/axios-create',
    files: ['src/shared/axios/create-axios.ts'],
    rules: { 'no-restricted-syntax': restrictedSyntax({ axiosCreate: true }) },
  },
  {
    name: 'exceptions/fetch-owner',
    files: ['src/server/upstream.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'history', message: SYNTAX.windowHistory.message },
      ],
    },
  },
  {
    name: 'exceptions/logger',
    files: ['src/shared/log/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    name: 'node-scripts',
    files: [
      'scripts/**/*.mjs',
      'eslint/**/*.mjs',
      '*.config.{ts,mjs}',
      'tests/**/*.ts',
      'e2e/**/*.ts',
    ],
    rules: { 'no-console': 'off' },
  },
])

// 레이어 경계 중 no-restricted-imports 로는 표현할 수 없는 규칙을 모은 로컬 플러그인.
// 규칙을 고치면 tests/eslint-rules.test.ts 의 픽스처도 함께 고친다(규칙이 조용히 풀리는 것을 막는다).
import path from 'node:path'

const SRC = path.resolve(import.meta.dirname, '..', 'src')
const SLICED_LAYERS = new Set(['views', 'widgets', 'features', 'entities'])

/** 파일이 속한 경계 폴더. 슬라이스가 있는 층이면 src/<layer>/<slice>, 아니면 src/<layer>. */
function boundaryOf(file) {
  const rel = path.relative(SRC, file)
  if (rel.startsWith('..')) return null
  const [layer, slice] = rel.split(path.sep)
  if (!layer) return null
  if (SLICED_LAYERS.has(layer) && slice && !slice.includes('.')) return path.join(SRC, layer, slice)
  return path.join(SRC, layer)
}

const noRelativeOutsideBoundary = {
  meta: {
    type: 'problem',
    docs: {
      description: '상대 경로로 슬라이스·레이어 밖을 import 하지 않는다(alias 규칙 우회 차단).',
    },
    messages: {
      outside:
        '"{{source}}" 는 이 슬라이스 밖을 가리킨다. 다른 슬라이스·레이어는 `@/<layer>/<slice>` barrel 로 import 한다(docs/architecture.md §레이어).',
    },
    schema: [],
  },
  create(context) {
    const boundary = boundaryOf(context.filename)
    if (!boundary) return {}
    const check = (node) => {
      const src = node.source
      if (!src || src.type !== 'Literal' || typeof src.value !== 'string') return
      if (!src.value.startsWith('.')) return
      const target = path.resolve(path.dirname(context.filename), src.value)
      if (target !== boundary && !target.startsWith(boundary + path.sep)) {
        context.report({ node: src, messageId: 'outside', data: { source: src.value } })
      }
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    }
  },
}

const SERVER_ONLY_SOURCES = [
  /^@\/shared\/axios\/kakao-server-axios$/,
  /^server-only$/,
  /^next\/headers$/,
]

const noServerImportInClient = {
  meta: {
    type: 'problem',
    docs: { description: "'use client' 파일은 서버 전용 모듈을 import 하지 않는다." },
    messages: {
      serverInClient:
        '\'use client\' 파일이 서버 전용 모듈 "{{source}}" 를 import 한다. 서버 값이 필요하면 서버 컴포넌트(app/page.tsx)에서 읽어 props·HydrationBoundary 로 넘긴다.',
    },
    schema: [],
  },
  create(context) {
    const body = context.sourceCode.ast.body
    const isClient = body.some(
      (n) => n.type === 'ExpressionStatement' && n.directive === 'use client',
    )
    if (!isClient) return {}
    return {
      ImportDeclaration(node) {
        const source = node.source.value
        if (typeof source === 'string' && SERVER_ONLY_SOURCES.some((re) => re.test(source))) {
          context.report({ node: node.source, messageId: 'serverInClient', data: { source } })
        }
      },
    }
  },
}

const requireServerOnly = {
  meta: {
    type: 'problem',
    docs: { description: "서버 전용 모듈(kakao-server-axios)은 import 'server-only' 로 시작한다." },
    messages: {
      missing:
        "서버 전용 모듈은 첫 줄에 import 'server-only' 가 있어야 한다. 브라우저 번들에 섞이면 빌드가 실패하도록 하기 위해서다.",
    },
    schema: [],
  },
  create(context) {
    return {
      Program(node) {
        const has = node.body.some(
          (n) => n.type === 'ImportDeclaration' && n.source.value === 'server-only',
        )
        if (!has) context.report({ node, messageId: 'missing' })
      },
    }
  },
}

const componentMatchesFileName = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'ui/·views/·widgets·features 슬라이스 루트(container)의 .tsx 는 파일 이름과 같은 이름의 컴포넌트를 export 한다.',
    },
    messages: {
      mismatch:
        '이 파일은 "{{name}}" 를 export 해야 한다(파일 이름 = 컴포넌트 이름). 다른 컴포넌트라면 파일을 나누거나 이름을 맞춘다.',
    },
    schema: [],
  },
  create(context) {
    const file = context.filename
    const container = /[\\/](widgets|features)[\\/][^\\/]+[\\/][^\\/]+\.tsx$/.test(file)
    if (!/\.tsx$/.test(file) || (!/[\\/](ui|views)[\\/]/.test(file) && !container)) return {}
    const name = path.basename(file, '.tsx')
    return {
      Program(node) {
        const exported = node.body.some((statement) => {
          if (statement.type !== 'ExportNamedDeclaration') return false
          const { declaration, specifiers } = statement
          if (declaration?.type === 'FunctionDeclaration') return declaration.id?.name === name
          if (declaration?.type === 'VariableDeclaration')
            return declaration.declarations.some(
              (d) => d.id.type === 'Identifier' && d.id.name === name,
            )
          return specifiers.some(
            (s) => s.exported.type === 'Identifier' && s.exported.name === name,
          )
        })
        if (!exported) context.report({ node, messageId: 'mismatch', data: { name } })
      },
    }
  },
}

export default {
  meta: { name: 'local' },
  rules: {
    'no-relative-outside-boundary': noRelativeOutsideBoundary,
    'no-server-import-in-client': noServerImportInClient,
    'require-server-only': requireServerOnly,
    'component-matches-file-name': componentMatchesFileName,
  },
}

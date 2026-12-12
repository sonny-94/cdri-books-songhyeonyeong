// 파일 위치 검사. eslint 가 "무엇을 import 하나"와 파일·슬라이스 이름을 본다면, 이 스크립트는 "어디에 무엇을 두나"를 본다
// (허용 폴더, 공개 API index.ts, widgets·features 루트 container .tsx, ui/ 컴포넌트 폴더 = PascalCase/PascalCase.tsx, hooks/use-*.ts, app 은 라우팅 파일만).
// 규칙 설명: docs/architecture.md §폴더 규칙
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const TOP = new Set([
  'app',
  'views',
  'widgets',
  'features',
  'entities',
  'shared',
  'server',
  'proxy.ts',
])
const SLICE_DIRS = {
  views: new Set([]),
  widgets: new Set(['ui', 'hooks', 'model']),
  features: new Set(['ui', 'hooks', 'model']),
  entities: new Set(['ui', 'model', 'api', 'repository', 'queries']),
}
const APP_FILES =
  /^(page|layout|template|error|global-error|not-found|loading|default)\.tsx$|^route\.ts$|^(globals\.css|favicon\.ico|icon\.(png|svg)|opengraph-image\.(png|jpg)|robots\.ts|sitemap\.ts)$/
const PASCAL = /^[A-Z][A-Za-z0-9]*$/

const dirs = (p) => (fs.existsSync(p) ? fs.readdirSync(p, { withFileTypes: true }) : [])

/** @returns {string[]} 문제 목록. 비어 있으면 통과. */
export function checkStructure(srcRoot) {
  const errors = []
  const rel = (p) => path.relative(path.dirname(srcRoot), p)

  for (const e of dirs(srcRoot)) {
    if (!TOP.has(e.name))
      errors.push(
        `${rel(path.join(srcRoot, e.name))}: src 최상위에는 ${[...TOP].join(', ')} 만 둔다`,
      )
  }

  // 슬라이스 층
  for (const [layer, allowed] of Object.entries(SLICE_DIRS)) {
    for (const slice of dirs(path.join(srcRoot, layer))) {
      const sliceDir = path.join(srcRoot, layer, slice.name)
      if (!slice.isDirectory()) {
        errors.push(`${rel(sliceDir)}: ${layer} 바로 아래에는 슬라이스 폴더만 둔다`)
        continue
      }
      // 슬라이스 이름(kebab-case)과 .ts 파일 이름은 eslint(check-file)가 본다.
      if (!fs.existsSync(path.join(sliceDir, 'index.ts')))
        errors.push(`${rel(sliceDir)}: 공개 API 인 index.ts 가 없다`)
      for (const child of dirs(sliceDir)) {
        const p = path.join(sliceDir, child.name)
        if (child.isDirectory() && !allowed.has(child.name)) {
          errors.push(
            `${rel(p)}: ${layer} 슬라이스 안에는 ${[...allowed].join(', ') || '(폴더 없음)'} 만 둔다`,
          )
        }
        // widgets·features 슬라이스 루트의 PascalCase .tsx 는 앱 상태를 읽는 container(docs/architecture.md §Pure UI)
        const container = layer !== 'entities' && /^[A-Z][A-Za-z0-9]*\.tsx$/.test(child.name)
        if (child.isFile() && layer !== 'views' && child.name !== 'index.ts' && !container) {
          errors.push(
            `${rel(p)}: 파일은 ${[...allowed].join('/')} 폴더 안에 둔다(widgets·features 는 루트에 container .tsx 도)`,
          )
        }
        if (
          child.isFile() &&
          layer === 'views' &&
          child.name !== 'index.ts' &&
          !/^[A-Z][A-Za-z0-9]*\.tsx$/.test(child.name) &&
          !/^[a-z0-9-]+\.ts$/.test(child.name)
        ) {
          errors.push(
            `${rel(p)}: views 슬라이스에는 PascalCase .tsx(화면), kebab-case .ts(데이터 로딩·메타데이터), index.ts 만 둔다`,
          )
        }
      }
      checkUi(path.join(sliceDir, 'ui'), errors, rel, false)
      for (const hook of dirs(path.join(sliceDir, 'hooks'))) {
        if (!/^use-[a-z0-9-]+\.tsx?$/.test(hook.name) && !/\.test\.tsx?$/.test(hook.name)) {
          errors.push(`${rel(path.join(sliceDir, 'hooks', hook.name))}: hooks 파일은 use-*.ts`)
        }
      }
    }
  }

  // shared/ui: 컴포넌트 폴더마다 index.ts
  checkUi(path.join(srcRoot, 'shared', 'ui'), errors, rel, true)

  // app: 라우팅 파일만
  const walkApp = (dir) => {
    for (const e of dirs(dir)) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) walkApp(p)
      else if (!APP_FILES.test(e.name))
        errors.push(
          `${rel(p)}: app 에는 라우팅 파일만 둔다. 화면은 views, 조각은 widgets/features 로`,
        )
    }
  }
  walkApp(path.join(srcRoot, 'app'))

  return errors
}

function checkUi(uiDir, errors, rel, requireIndex) {
  for (const comp of dirs(uiDir)) {
    const p = path.join(uiDir, comp.name)
    if (!comp.isDirectory() || !PASCAL.test(comp.name)) {
      errors.push(`${rel(p)}: ui 아래에는 PascalCase 컴포넌트 폴더만 둔다(ui/Button/Button.tsx)`)
      continue
    }
    if (!fs.existsSync(path.join(p, `${comp.name}.tsx`)))
      errors.push(`${rel(p)}: ${comp.name}.tsx 가 없다`)
    if (requireIndex && !fs.existsSync(path.join(p, 'index.ts')))
      errors.push(`${rel(p)}: index.ts 가 없다`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = checkStructure(path.resolve('src'))
  if (errors.length) {
    console.error(errors.join('\n'))
    console.error(
      '\n파일을 맞는 위치로 옮긴다. 규칙 자체가 틀렸다면 docs/architecture.md 와 이 스크립트를 함께 고친다.',
    )
    process.exit(1)
  }
}

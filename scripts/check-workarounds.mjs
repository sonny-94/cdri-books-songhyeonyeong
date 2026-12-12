// 우회 표식 검사. 아래 "우회 신호"가 있는 줄에는 같은 줄이나 바로 윗줄에
//   // WORKAROUND(<이슈 URL>): <왜 정석으로 못 하는지>
// 가 있어야 한다. 근거 없는 우회가 쌓이는 것을 막고, 이슈가 닫히면 찾아서 걷어낼 수 있게 하기 위해서다.
// 규칙 설명: docs/rules.md §우회 절차
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SIGNALS = [
  { name: 'eslint-disable', re: /eslint-disable/ },
  { name: '@ts-expect-error', re: /@ts-expect-error/ },
  { name: 'as unknown as', re: /\bas unknown as\b/ },
  // hydration 경고를 지우는 속성. 테마 스크립트처럼 정말 서버·클라이언트가 달라야 하는 곳에만, 근거와 함께.
  { name: 'suppressHydrationWarning', re: /suppressHydrationWarning/ },
]
const MARKER = /WORKAROUND\(https?:\/\/[^\s)]+\):\s*\S+/

const ROOTS = ['src', 'scripts', 'eslint', 'tests', 'e2e']
// 이 검사기와 lint 규칙을 시험하는 파일은 우회 신호를 "데이터"로 담고 있어 제외한다. 다른 파일은 추가하지 않는다.
const SKIP = new Set(
  [
    fileURLToPath(import.meta.url),
    'tests/check-workarounds.test.ts',
    'tests/eslint-rules.test.ts',
  ].map((f) => path.resolve(f)),
)
const SKIP_DIRS = new Set(['node_modules', 'fixtures', 'generated'])

/** @returns {{ line: number, signal: string }[]} */
export function findViolations(text) {
  const lines = text.split('\n')
  const out = []
  lines.forEach((line, i) => {
    for (const s of SIGNALS) {
      if (!s.re.test(line)) continue
      if (MARKER.test(line) || MARKER.test(lines[i - 1] ?? '')) continue
      out.push({ line: i + 1, signal: s.name })
    }
  })
  return out
}

function* walk(dir) {
  if (!fs.existsSync(dir)) return
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(full)
    } else if (/\.(ts|tsx|mjs|js)$/.test(entry.name) && !SKIP.has(full)) {
      yield full
    }
  }
}

export function checkFiles(files) {
  const problems = []
  for (const file of files) {
    for (const v of findViolations(fs.readFileSync(file, 'utf8'))) {
      problems.push(
        `${path.relative(process.cwd(), file)}:${v.line} ${v.signal} 에 WORKAROUND(<issue URL>): <이유> 주석이 없다`,
      )
    }
  }
  return problems
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const files = args.length
    ? args.map((f) => path.resolve(f))
    : ROOTS.flatMap((r) => [...walk(path.resolve(r))])
  const problems = checkFiles(files.filter((f) => !SKIP.has(f)))
  if (problems.length) {
    console.error(problems.join('\n'))
    console.error(
      '\n정석 수정이 가능하면 우회를 지운다. 불가피하면 이슈를 만들고 링크와 이유를 남긴다(docs/rules.md).',
    )
    process.exit(1)
  }
}

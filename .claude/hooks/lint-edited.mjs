// PostToolUse 훅: Claude 가 파일을 고칠 때마다 그 파일에 검사를 돌린다.
// 실패하면 exit 2 + stderr 로 Claude 에게 오류를 돌려준다(Claude 는 이를 보고 고친다).
// 규칙을 끄는 것으로 통과시키지 않는다 — AGENTS.md "정석대로 개발한다".
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
let input = ''
for await (const chunk of process.stdin) input += chunk

const file = JSON.parse(input || '{}').tool_input?.file_path
if (!file) process.exit(0)

const rel = path.relative(root, path.resolve(root, file))
const linted = /^(src|scripts|eslint|tests|e2e)\//.test(rel) && /\.(ts|tsx|mjs)$/.test(rel)
if (!linted) process.exit(0)

const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: 'utf8' })
const failures = []

const eslint = run(path.join(root, 'node_modules/.bin/eslint'), ['--no-warn-ignored', rel])
if (eslint.status !== 0) failures.push(`[eslint]\n${eslint.stdout}${eslint.stderr}`)

const structure = run('node', ['scripts/check-structure.mjs'])
if (structure.status !== 0) failures.push(`[check-structure]\n${structure.stderr}`)

const workarounds = run('node', ['scripts/check-workarounds.mjs', rel])
if (workarounds.status !== 0) failures.push(`[check-workarounds]\n${workarounds.stderr}`)

if (failures.length) {
  process.stderr.write(
    `${rel} 검사 실패. 규칙을 끄지 말고 코드를 고친다(docs/architecture.md, docs/rules.md).\n\n${failures.join('\n').slice(0, 6000)}`,
  )
  process.exit(2)
}

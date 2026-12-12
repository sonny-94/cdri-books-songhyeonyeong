// Stop 훅: 턴을 끝내기 전에 typecheck 와 바뀐 파일 관련 테스트를 돌린다.
// 실패하면 exit 2 로 한 번 더 일하게 한다. 이미 한 번 막았으면(stop_hook_active) 통과시켜 무한 반복을 막는다.
import { spawnSync } from 'node:child_process'

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
let input = ''
for await (const chunk of process.stdin) input += chunk
if (JSON.parse(input || '{}').stop_hook_active) process.exit(0)

const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: 'utf8' })

const status = run('git', ['status', '--porcelain', '--', '.'])
if (status.status !== 0) process.exit(0) // git 저장소가 아니면 건너뛴다
const changed = status.stdout
  .split('\n')
  .map((line) => line.slice(3).trim())
  .filter((f) => /\.(ts|tsx)$/.test(f))
if (changed.length === 0) process.exit(0)

const failures = []
const typecheck = run('pnpm', ['typecheck'])
if (typecheck.status !== 0) failures.push(`[typecheck]\n${typecheck.stdout.slice(-4000)}`)

const tests = run('pnpm', ['exec', 'vitest', 'related', '--run', '--passWithNoTests', ...changed])
if (tests.status !== 0) failures.push(`[vitest related]\n${tests.stdout.slice(-4000)}`)

if (failures.length) {
  process.stderr.write(
    '끝내기 전 검증이 실패했다. 이번 작업 때문이면 고치고, 다른 작업(다른 세션)의 변경 때문이면 고치지 말고 보고한다.\n\n' +
      failures.join('\n'),
  )
  process.exit(2)
}

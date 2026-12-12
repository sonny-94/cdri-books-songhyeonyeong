// Stop 훅: 턴을 끝내기 전에 이번 변경(diff)을 리뷰어가 읽기 전용으로 검토하고, 문제가 있으면 끝내지 못하게 막는다.
// lint·테스트가 못 보는 땜질 — 증상 위치 수정, 같은 판단 중복, 테스트 기대값을 현재 동작에 맞춘 수정 — 을 잡기 위해서다.
//
// - 체크리스트는 .claude/agents/reviewer.md 본문 하나다(대화형 리뷰와 같은 기준).
// - `claude -p` 를 읽기 전용 도구(Read, Grep, Glob)로 부르고, diff 는 stdin 으로 넘긴다.
// - 첫 줄이 FAIL 이면 {"decision":"block"} 으로 막고 지적 내용을 Claude 에게 돌려준다.
// - 같은 diff 는 다시 검토하지 않는다(.git/review-gate.json 에 마지막 diff 해시와 결과).
//   FAIL 뒤 아무것도 고치지 않고 다시 끝내려 하면 막지 않는다 — 리뷰어와 의견이 다르면 이유를 보고하고 끝낸다(무한 반복 방지).
// - claude CLI 가 없거나 실패하면 막지 않고 경고만 남긴다(리뷰 불가가 작업을 멈추게 하지 않도록). REVIEW_GATE=off 로 끌 수 있다.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
if (process.env.REVIEW_GATE === 'off' || process.env.REVIEW_GATE_RUNNING) process.exit(0)
// 훅 입력(stdin JSON)은 쓰지 않는다 — 막을지는 diff 와 지난 검토 기록(review-gate.json)으로 정한다.

const git = (...args) =>
  spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const top = git('rev-parse', '--git-dir')
if (top.status !== 0) process.exit(0) // git 저장소가 아니면 건너뛴다

// 추적 중인 파일의 변경 + 새 파일(무시 목록 제외)
let diff = git('diff', 'HEAD', '--', '.').stdout
const untracked = git('ls-files', '--others', '--exclude-standard', '--', '.')
  .stdout.split('\n')
  .filter(Boolean)
for (const file of untracked) {
  const full = path.join(root, file)
  if (fs.statSync(full).size > 200_000) continue
  diff += `\n--- /dev/null\n+++ b/${file} (new file)\n${fs.readFileSync(full, 'utf8')}`
}
if (!diff.trim()) process.exit(0)

const LIMIT = 120_000
const truncated = diff.length > LIMIT
if (truncated) diff = diff.slice(0, LIMIT)

const hash = createHash('sha256').update(diff).digest('hex')
const stateFile = path.resolve(root, top.stdout.trim(), 'review-gate.json')
const last = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : {}
if (last.hash === hash) process.exit(0) // 같은 diff 는 이미 검토했다(PASS 든, 고치지 않은 FAIL 이든)

const reviewer = fs
  .readFileSync(path.join(root, '.claude/agents/reviewer.md'), 'utf8')
  .replace(/^---[\s\S]*?---\n/, '')
const prompt = `${reviewer}

## 이번 검토의 형식
- 검토 대상 diff 는 stdin 으로 주어진다${truncated ? '(너무 커서 앞부분만 주어졌다 — 필요하면 Read 로 파일을 연다)' : ''}. 저장소 파일은 Read/Grep/Glob 으로 읽을 수 있다.
- lint·타입·테스트가 이미 막는 것은 지적하지 않는다. 확실한 문제만 지적한다(추측·취향 금지).
- 첫 줄은 정확히 PASS 또는 FAIL. FAIL 이면 둘째 줄부터 문제를 위 출력 형식으로 쓴다.`

const result = spawnSync(
  'claude',
  [
    '-p',
    prompt,
    '--allowedTools',
    'Read',
    'Grep',
    'Glob',
    '--model',
    process.env.REVIEW_GATE_MODEL ?? 'sonnet',
  ],
  {
    cwd: root,
    input: diff,
    encoding: 'utf8',
    env: { ...process.env, REVIEW_GATE_RUNNING: '1' },
    timeout: 280_000,
    maxBuffer: 16 * 1024 * 1024,
  },
)
if (result.status !== 0 || !result.stdout.trim()) {
  const detail = (result.error?.message ?? `${result.stderr}${result.stdout}`).trim().slice(0, 300)
  process.stderr.write(
    `review-gate: 리뷰를 실행하지 못했다 — 막지 않고 넘어간다. claude CLI 로그인 상태를 확인한다(claude auth login). ${detail}\n`,
  )
  process.exit(0)
}

const verdict = result.stdout.trim()
const failed = /^FAIL\b/.test(verdict)
fs.writeFileSync(
  stateFile,
  JSON.stringify({ hash, verdict: failed ? 'FAIL' : 'PASS', at: new Date().toISOString() }),
)
if (failed) {
  process.stdout.write(
    JSON.stringify({
      decision: 'block',
      reason: `리뷰어(.claude/agents/reviewer.md)가 이번 변경에서 문제를 찾았다. 근본 원인에서 고친다. 지적이 틀렸다고 판단하면 고치지 말고 이유를 사용자에게 보고한다(같은 diff 는 다시 막지 않는다).\n\n${verdict.slice(0, 6000)}`,
    }),
  )
}

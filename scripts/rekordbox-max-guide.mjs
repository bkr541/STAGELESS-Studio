// The guided Maximum Accessibility Discovery test. ./launch_logging.command opens it in a second Terminal window; it can also be run by hand.
//   node scripts/rekordbox-max-guide.mjs                    walk every step (steps already done are not repeated)
//   node scripts/rekordbox-max-guide.mjs --phase voiceover  one phase only
//   node scripts/rekordbox-max-guide.mjs --list             show the steps
//   node scripts/rekordbox-max-guide.mjs <session dir>      a particular session (default: the newest one)
// It only appends commands to <session>/control/commands.jsonl; the discovery reader does the reading.
import { createRequire } from 'node:module'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import readline from 'node:readline/promises'

const require = createRequire(import.meta.url)
const { STEPS, PHASES, SEPARATE_RUNS } = require('../native/rekordbox/rekordboxMaxSteps.cjs')

const args = process.argv.slice(2)
const phaseAt = args.indexOf('--phase')
const phase = phaseAt >= 0 ? args[phaseAt + 1] : null
if (args.includes('--list')) {
  for (const step of STEPS) console.log(`${step.phase.padEnd(24)} ${step.id.padEnd(26)} ${step.title}`)
  console.log('\nSeparate recordings:')
  for (const run of SEPARATE_RUNS) console.log(`  ${run.title}\n    ${run.how}`)
  process.exit(0)
}
if (phase && !PHASES.includes(phase)) { console.error(`Unknown phase. Phases: ${PHASES.join(', ')}`); process.exit(64) }

const root = path.resolve('artifacts/link-test')
const given = args.find((a, i) => !a.startsWith('--') && (phaseAt < 0 || i !== phaseAt + 1))
const session = given ? path.resolve(given)
  : existsSync(root) ? readdirSync(root).filter(name => !name.startsWith('.')).sort().map(name => path.join(root, name)).filter(dir => existsSync(path.join(dir, 'session.txt')) && readFileSync(path.join(dir, 'session.txt'), 'utf8').includes('maximum=1')).at(-1)
    : null
if (!session || !existsSync(session)) { console.error('No maximum session found. Start ./launch_logging.command first.'); process.exit(1) }

const control = path.join(session, 'control')
mkdirSync(control, { recursive: true })
const commands = path.join(control, 'commands.jsonl')
const progressFile = path.join(control, 'guide-progress.json')
const progress = existsSync(progressFile) ? JSON.parse(readFileSync(progressFile, 'utf8')) : { steps: {} }
const save = (id, entry) => { progress.steps[id] = { ...entry, at: new Date().toISOString() }; writeFileSync(progressFile, `${JSON.stringify(progress, null, 2)}\n`) }

const statuses = () => {
  const file = path.join(control, 'status.jsonl')
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap(line => { try { return [JSON.parse(line)] } catch { return [] } })
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let sequence = 0
async function send(command, { quiet = false, timeoutMs = 900_000 } = {}) {
  const id = `${Date.now()}-${sequence += 1}`
  appendFileSync(commands, `${JSON.stringify({ id, ...command })}\n`)
  const started = Date.now()
  let seen = statuses().length
  while (Date.now() - started < timeoutMs) {
    const all = statuses()
    for (const status of all.slice(seen)) if (!quiet && status.event === 'experiment') console.log(`    ... ${status.phase}`)
    seen = all.length
    const done = all.find(status => status.event === 'done' && status.id === id)
    if (done) {
      if (done.capped) console.log('\x07  !! Recording has stopped writing (size or free-disk limit). Free disk space and restart the session.')
      if (done.error) console.log(`  !! ${done.error}`)
      return done
    }
    await sleep(500)
  }
  console.log('  !! The reader did not answer. Is STAGELESS still running, with Integration on and recording not paused?')
  return null
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
async function choose(step) {
  const answer = (await rl.question('  [Return] do it · s skip · q quit  > ')).trim().toLowerCase()
  if (answer === 'q') { rl.close(); process.exit(0) }
  if (answer === 's') { save(step.id, { result: 'skipped', reason: (await rl.question('  why (not available, no time ...)? ')).trim() }); return false }
  return true
}

const actions = {
  async manual(step) {
    await rl.question('  Do it now, then press Return... ')
    for (;;) {
      const done = await send({ cmd: 'context', config: step.config, step: step.id }, { timeoutMs: 120_000 })
      const system = done?.state?.system ?? {}
      const wrong = Object.entries(step.expect ?? {}).filter(([key, value]) => system[key] !== value)
      if (!wrong.length) return { result: 'done', system }
      console.log(`  The reader still measures: ${wrong.map(([key]) => `${key}=${system[key]}`).join(', ')}`)
      const answer = (await rl.question('  [Return] check again · c continue anyway · s skip  > ')).trim().toLowerCase()
      if (answer === 'c') return { result: 'done', warning: `state not confirmed: ${wrong.map(([key]) => key).join(', ')}`, system }
      if (answer === 's') return { result: 'skipped', reason: 'setting could not be confirmed', system }
    }
  },
  async capture(step) {
    console.log(`  After you press Return you have ${step.delay} s to do this in Rekordbox. A beep means the scan has finished.`)
    await rl.question('  Press Return to start... ')
    const done = await send({ cmd: 'capture', config: step.config, step: step.id, delay: step.delay })
    process.stdout.write('\x07')
    return done && !done.error ? { result: 'done' } : { result: 'failed', reason: done?.error ?? 'no answer' }
  },
  async point(step) {
    await send({ cmd: 'context', config: step.config, step: step.id }, { quiet: true })
    const targets = {}
    for (const [key, label] of step.targets) {
      await send({ cmd: 'context', config: step.config, step: `${step.id}:${key}` }, { quiet: true })
      const before = statuses().length
      console.log(`  → Hold the pointer over ${label}   (30 s, or leave it to skip)`)
      let got = null
      for (let i = 0; i < 60 && !got; i += 1) {
        await sleep(500)
        got = statuses().slice(before).find(status => status.event === 'pointer' && status.forStep === `${step.id}:${key}`) ?? null
      }
      if (got) { process.stdout.write('\x07'); console.log(`    captured: ${got.element?.role ?? 'nothing'} ${got.element?.title ?? got.element?.value?.v ?? ''}`) } else console.log('    not captured')
      targets[key] = got ? 'captured' : 'not captured'
    }
    return { result: Object.values(targets).includes('captured') ? 'done' : 'skipped', targets }
  },
  async ask(step) {
    const answers = {}
    for (const [key, label] of step.questions) {
      const text = (await rl.question(`  ${label}: `)).trim()
      if (text) { answers[key] = text; await send({ cmd: 'note', kind: `ground-truth:${key}`, text, config: step.config, step: step.id }, { quiet: true }) }
    }
    return { result: Object.keys(answers).length ? 'done' : 'skipped', answers }
  },
  async findings(step) {
    for (const prompt of step.prompts ?? [step.prompt]) {
      const text = (await rl.question(`  ${prompt} `)).trim()
      if (text) await send({ cmd: 'note', kind: step.findingKind, text: `${prompt} — ${text}`, config: step.config, step: step.id }, { quiet: true })
    }
    return { result: 'done' }
  },
  async experiment(step) {
    await rl.question('  Press Return to run the experiment... ')
    const done = await send({ cmd: 'experiment', config: step.config, step: step.id }, { timeoutMs: 1_800_000 })
    process.stdout.write('\x07')
    return done ? { result: 'done' } : { result: 'failed' }
  },
  async enable(step) {
    const done = await send({ cmd: 'enable', attribute: step.attribute, config: step.config, step: step.id })
    console.log(done?.active ? `  ${step.attribute} is on (read back).` : `  ${step.attribute} was not turned on (not supported or not settable).`)
    return { result: done?.active ? 'done' : 'not-applicable' }
  },
  async arm(step) {
    const done = await send({ cmd: 'arm', attribute: step.attribute, config: step.config, step: step.id })
    return done ? { result: 'done' } : { result: 'failed' }
  },
  async restore(step) {
    const done = await send({ cmd: 'restore', config: step.config, step: step.id })
    const left = done?.stillChanged ?? null
    if (left?.length) console.log(`  !! Could not restore: ${left.join(', ')}. Restart Rekordbox to reset it.`)
    return { result: done && !left?.length ? 'done' : 'failed' }
  },
}

console.log(`Session: ${session}`)
console.log('Waiting for the discovery reader to see Rekordbox...')
for (let i = 0; ; i += 1) {
  if (statuses().some(status => status.event === 'target')) break
  if (i === 20) console.log('  Still waiting. Check: Rekordbox is running, STAGELESS Integration is on, Accessibility permission was granted.')
  await sleep(1000)
}
console.log('Connected.\n')

for (const step of STEPS) {
  if (phase && step.phase !== phase) continue
  if (!phase && progress.steps[step.id]?.result === 'done') continue
  console.log(`\n[${step.phase}] ${step.title}`)
  if (step.instructions) console.log(`  ${step.instructions}`)
  if (!(await choose(step))) continue
  save(step.id, await actions[step.kind](step))
}

// Nothing is left switched on.
await send({ cmd: 'restore', config: 'after-test', step: 'guide-end' }, { quiet: true, timeoutMs: 60_000 })
console.log('\nSteps finished. Check VoiceOver, Full Keyboard Access and Accessibility Inspector are back to how they were.')
console.log('Then quit STAGELESS with Cmd+Q and wait for the reports.')
console.log('\nSeparate recordings still to do if wanted:')
for (const run of SEPARATE_RUNS) console.log(`  ${run.title}: ${run.how}`)
rl.close()

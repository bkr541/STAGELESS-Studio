// Verifies a discovery session: fails if any element has a question without a recorded outcome, the recording was cut short, or an
// activation attribute was not confirmed restored. Also rebuilds the coverage reports.
//   node scripts/rekordbox-coverage-check.mjs artifacts/link-test/<session>
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { checkCoverage, generateCoverageReport } = require('../native/rekordbox/rekordboxCoverage.cjs')
const dir = process.argv[2] && path.resolve(process.argv[2])
if (!dir || !existsSync(dir)) { console.error('Usage: node scripts/rekordbox-coverage-check.mjs <session dir>'); process.exit(64) }
await generateCoverageReport(dir)
const result = await checkCoverage(dir)
console.log(`Coverage reports: ${path.join(dir, 'reports')}`)
console.log(`Coverage check ${result.pass ? 'PASSED' : 'FAILED'}: ${result.elements} element records, ${result.explicitQuestions} attribute questions, ${result.parameterizedPairs} parameterized pairs`)
for (const item of result.failures) console.log(`  ${item.kind}: ${item.count} (e.g. ${item.examples[0]})`)
process.exit(result.pass ? 0 : 1)

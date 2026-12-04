// Builds (or rebuilds) the catalogs, browser files and reports of a STAGELESS Link discovery session from its raw capture.
//   node scripts/rekordbox-discovery-report.mjs artifacts/link-test/<session>
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { generateDiscoveryReport } = require('../native/rekordbox/rekordboxDiscoveryReport.cjs')
const dir = process.argv[2] && path.resolve(process.argv[2])
if (!dir || !existsSync(dir)) { console.error('Usage: node scripts/rekordbox-discovery-report.mjs <session dir>'); process.exit(64) }
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const { statistics, availability } = await generateDiscoveryReport(dir, { appVersion: version })
console.log(`Discovery report: ${path.join(dir, 'diagnostics', 'data-discovery-report.md')}`)
console.log(`  ${statistics.completeSnapshots}/${statistics.snapshotsStarted} complete snapshots, ${statistics.uniqueElements} elements, ${statistics.uniqueRoles} roles, ${statistics.uniqueAttributes} attributes, ${statistics.notificationsReceived} notifications`)
for (const row of availability) console.log(`  ${row.status.padEnd(28)} ${row.item}`)

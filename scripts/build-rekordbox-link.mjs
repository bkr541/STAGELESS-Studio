// Compiles the STAGELESS Link readers with the Xcode command line tools. macOS only.
//   rbax           the live deck reader (native/rekordbox/link/rbax.swift)
//   rbax-discover  the comprehensive discovery reader used during a test recording (rbaxDiscover.swift, rbaxDiscoverMax.swift)
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

if (process.platform !== 'darwin') { console.log('STAGELESS Link readers: macOS only, nothing to build.'); process.exit(0) }
const dir = path.resolve('native/rekordbox/link')
mkdirSync(path.join(dir, 'bin'), { recursive: true })
for (const [sources, binary, flags] of [[['rbax.swift'], 'rbax', []], [['rbaxDiscover.swift', 'rbaxDiscoverMax.swift'], 'rbax-discover', ['-parse-as-library']]]) {
  execFileSync('swiftc', ['-O', ...flags, ...sources.map(source => path.join(dir, source)), '-o', path.join(dir, 'bin', binary)], { stdio: 'inherit' })
  console.log(`Built native/rekordbox/link/bin/${binary}`)
}

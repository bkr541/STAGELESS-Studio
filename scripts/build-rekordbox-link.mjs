// Compiles the STAGELESS Link reader (native/rekordbox/link/rbax.swift) with the Xcode command line tools. macOS only.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

if (process.platform !== 'darwin') { console.log('STAGELESS Link reader: macOS only, nothing to build.'); process.exit(0) }
const dir = path.resolve('native/rekordbox/link')
mkdirSync(path.join(dir, 'bin'), { recursive: true })
execFileSync('swiftc', ['-O', path.join(dir, 'rbax.swift'), '-o', path.join(dir, 'bin', 'rbax')], { stdio: 'inherit' })
console.log('Built native/rekordbox/link/bin/rbax')

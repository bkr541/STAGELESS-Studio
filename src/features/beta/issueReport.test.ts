// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lib/logger', () => ({
  getRecentLogEntries: () => [{
    timestamp: 0, level: 'warn', category: 'media',
    message: 'Upload of /Users/kody/Music/set.mp3 failed for dj@example.com at https://abc.supabase.co/storage/v1/object/sign/media/x.mp3?token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abcdefgh',
    context: { path: 'C:\\Users\\Kody\\Desktop\\a.png', id: 'a'.repeat(40) },
  }],
}))
const { collectIssueDiagnostics, issueReportRow, sanitizeDiagnosticText, validateIssueReport } = await import('./issueReport')

describe('issue reports (UX-01)', () => {
  it('removes link paths and queries, file paths, tokens, emails and long ids from diagnostics', () => {
    const text = sanitizeDiagnosticText('see https://abc.supabase.co/storage/v1/object/sign/a.mp3?token=secret and /Users/kody/Music and eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abcdefgh and dj@example.com and file:///Users/kody/a.mp3')
    expect(text).toBe('see https://abc.supabase.co/… and <path> and <token> and <email> and <app-file>')
  })

  it('removes every absolute path, keeping only the file type (audit SUPPORT-05)', () => {
    expect(sanitizeDiagnosticText('loaded /Volumes/REVERIE/Contents/Huey/Artist - Track.mp3 ok')).toBe('loaded <path>.mp3 ok')
    expect(sanitizeDiagnosticText('C:\\Users\\dj\\My Music\\Opening Set.wav, next')).toBe('<path>.wav, next')
    expect(sanitizeDiagnosticText('read "/Volumes/REVERIE/PIONEER/rekordbox/export.pdb" failed')).toBe('read "<path>.pdb" failed')
    expect(sanitizeDiagnosticText('open D:\\Sets\\Friday\\intro.wav')).toBe('open <path>.wav')
    expect(sanitizeDiagnosticText('share \\\\nas\\music\\set.flac')).toBe('share <path>.flac')
    expect(sanitizeDiagnosticText('/private/var/folders/x1/T/stageless-render.png')).toBe('<path>.png')
    // Ordinary words with slashes, relative app paths and kept origins are left alone.
    expect(sanitizeDiagnosticText('and/or src/components/Stage.tsx https://example.com')).toBe('and/or src/components/Stage.tsx https://example.com')
  })

  it('collects the build, platform and a sanitized log, and nothing personal', () => {
    const diagnostics = collectIssueDiagnostics({ activity: { engine: 'cinema2', preset: 'drmvyz.cinema2.depth' } }) as { recentLog: { message: string; context?: string }[]; activity: Record<string, unknown> }
    const log = JSON.stringify(diagnostics.recentLog)
    for (const secret of ['kody', 'dj@example.com', 'token=', 'eyJ', 'a'.repeat(40)]) expect(log).not.toContain(secret)
    expect(diagnostics.activity).toEqual({ engine: 'cinema2', preset: 'drmvyz.cinema2.depth' })
  })

  it('sends diagnostics only when asked, and requires a description', () => {
    expect(issueReportRow({ category: 'other', summary: ' It froze ', steps: '', includeDiagnostics: false })).toMatchObject({ summary: 'It froze', steps: null, diagnostics: null })
    expect(issueReportRow({ category: 'other', summary: 'x', steps: '', includeDiagnostics: true }).diagnostics).not.toBeNull()
    expect(validateIssueReport({ summary: '  ', steps: '' })).toBe('Say what happened.')
  })
})

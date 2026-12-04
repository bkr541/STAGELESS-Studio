/** Display-name aliases apply only to search/filter input, never serialized engine identities. */
export function normalizeEngineSearchQuery(query: string): string {
  return query
    .replace(/\bcinema\s*2(?:\.0)?\b(?![.\d])/gi, 'Cinema')
    .replace(/\bsound\s+drawing\s+xy\b/gi, 'Sound Drawing')
}

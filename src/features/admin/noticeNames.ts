/** How many names a notice lists before it counts the rest, so a change to every scene does not fill the Notifications drawer. */
const LISTED = 10

export const quoted = (name: string) => `“${name}”`

/** “A”, “B”, “C”; past ten names the rest are counted ("and 4 more"). */
export function quotedNames(names: readonly string[]): string {
  const listed = names.slice(0, LISTED).map(quoted).join(', ')
  return names.length > LISTED ? `${listed} and ${names.length - LISTED} more` : listed
}

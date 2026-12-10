/** A visible, account-local object name, with its saved ID as the fallback. */
export function noticeObject(kind: string, name?: string | null, id?: string | number | null): string {
  return name?.trim() ? `${kind} “${name.trim()}”` : id != null && String(id).trim() ? `${kind} ${id}` : kind
}

export function noticeMessage(subject: string | undefined, message: string): string {
  return subject?.trim() ? `${subject.trim()}: ${message}` : message
}

export function noticeObjects(kind: string, objects: readonly { id?: string | number; name?: string | null; title?: string | null; fileName?: string | null }[]): string {
  return objects.map(object => noticeObject(kind, object.title || object.name || object.fileName, object.id)).join(', ')
}

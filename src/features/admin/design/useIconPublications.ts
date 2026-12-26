import { useEffect, useState } from 'react'
import { fetchPublishedIcons, setIconPublished } from './iconPublicationsApi'

const reason = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error.')
/** PostgREST's wording when the table has not been created yet. */
const tableMissing = (message: string) => /admin_icon_publications/.test(message) && /could not find|does not exist/i.test(message)

/** Which icons are marked Published, and saving a change to one. A change shows at once and is undone if it cannot be saved. */
export function useIconPublications() {
  const [published, setPublished] = useState<ReadonlySet<string> | null>(null)
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set())
  const [error, setError] = useState<{ title: string; message: string } | null>(null)

  useEffect(() => {
    let current = true
    fetchPublishedIcons().then(
      ids => { if (current) setPublished(new Set(ids)) },
      failure => {
        if (!current) return
        const message = reason(failure)
        setError({ title: 'Published marks are unavailable', message: tableMissing(message) ? 'Apply migration 0078_admin_icon_publications.sql, then reopen this page.' : message })
      },
    )
    return () => { current = false }
  }, [])

  const mark = (set: ReadonlySet<string>, id: string, on: boolean) => {
    const next = new Set(set)
    if (on) next.add(id)
    else next.delete(id)
    return next
  }

  const toggle = async (id: string, on: boolean) => {
    setError(null)
    setPublished(current => current && mark(current, id, on))
    setSaving(current => mark(current, id, true))
    try { await setIconPublished(id, on) }
    catch (failure) {
      setPublished(current => current && mark(current, id, !on))
      setError({ title: 'The Published mark was not saved', message: reason(failure) })
    } finally { setSaving(current => mark(current, id, false)) }
  }

  return { published, saving, error, toggle }
}

import { adminDb, adminRequest } from '../adminApi'

/** The Published marks on icons (migration 0078): a row means the icon has been reviewed and is for production use. */
const TABLE = 'admin_icon_publications'

export async function fetchPublishedIcons(): Promise<string[]> {
  const rows = await adminRequest<{ icon_id: string }[]>(() => adminDb.from(TABLE).select('icon_id'))
  return (rows ?? []).map(row => row.icon_id)
}

export async function setIconPublished(iconId: string, published: boolean): Promise<void> {
  await adminRequest(() => (published
    // Another admin may have published it first; that is the state wanted.
    ? adminDb.from(TABLE).upsert({ icon_id: iconId }, { onConflict: 'icon_id', ignoreDuplicates: true })
    : adminDb.from(TABLE).delete().eq('icon_id', iconId)))
}

import { AdminPage } from '../AdminPage'

/** Design → Icons: the page for the app's icons. It has no records yet. */
export function IconsTab() {
  return (
    <AdminPage crumb="Design / Icons" title="Icons" description="The icons used across the app.">
      <p className="adm-empty">Nothing here yet.</p>
    </AdminPage>
  )
}

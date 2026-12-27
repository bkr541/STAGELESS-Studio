import type { ReactNode } from 'react'
import { AppIcon } from '../../../shared/icons/AppIcon'

/** The inside of every analysis group header: chevron, spaced capitals, and a quiet count at the right. */
export function TimelineGroupHeading({ title, meta, icon }: { title: string; meta?: ReactNode; icon?: ReactNode }) {
  return <>
    <span className="ttv-chevron" aria-hidden="true">{icon ?? <AppIcon kind="chevronDown" size={16} />}</span>
    <span className="ttv-group-name">{title}</span>
    {meta != null && meta !== '' && <span className="ttv-group-meta">{meta}</span>}
  </>
}

import type { ReactNode } from 'react'
import { DrawerNotice } from '../shared/DrawerNotice'
import { reportedDetails } from '../shared/noticeCause'
import type { MediaNotice } from './mediaNotices'

/** One Media Library / Media Manager card. `children` are its action buttons. */
export function MediaNoticeCard({ notice, role = 'alert', className, subject, onDismiss, children }: {
  notice: MediaNotice
  role?: 'status' | 'alert'
  className?: string
  subject?: string
  onDismiss?: () => void
  children?: ReactNode
}) {
  return (
    <DrawerNotice className={className} tone={notice.tone} role={role} title={notice.title} subject={subject} onDismiss={onDismiss} details={reportedDetails(notice.reported)}>
      {notice.message}{children ? <>{' '}{children}</> : null}
    </DrawerNotice>
  )
}

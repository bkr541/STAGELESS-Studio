import { useEffect } from 'react'
import { NoticeCard, type NoticeCardTone } from '../react/controls/NoticeCard'
import { notify, useNotificationPage, useNotificationStore } from '../../../stores/notificationStore'
import { noticeMessage } from '../../../lib/noticeIdentity'

/**
 * A notice raised inside a surface that covers the page header (the Settings pop-up, a builder popover, a dialog). A
 * DrawerNotice lives only while its source is open, which is exactly when the bell cannot be reached, so this posts a
 * message that stays in the page's Notifications until the user dismisses it. An identical message is replaced, not
 * stacked. Like DrawerNotice, it draws the card in place only when there is no page (a component on its own, a test).
 */
export function PostedNotice({ tone = 'info', title, message, subject }: { tone?: NoticeCardTone; title: string; message: string; subject?: string }) {
  const page = useNotificationPage()

  useEffect(() => {
    if (!page) return
    const { events, dismissEvent } = useNotificationStore.getState()
    for (const event of events[page]) {
      if (event.title === title && event.message === noticeMessage(subject, message)) dismissEvent(page, event.id)
    }
    notify(page, { tone, title, message, subject })
  }, [page, tone, title, message, subject])

  if (page) return null
  return <NoticeCard tone={tone} title={title} subject={subject} role={tone === 'error' ? 'alert' : 'status'}>{message}</NoticeCard>
}

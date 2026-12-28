import { MediaNoticeCard } from '../../media/MediaNoticeCard'
import { recordingErrorNotice } from './outputNotices'

/** The recorder's error card, shared by both recording panels. */
export function RecordingErrorCard({ error }: { error: string }) {
  const notice = recordingErrorNotice(error)
  return <MediaNoticeCard notice={notice} subject={notice.subject} />
}

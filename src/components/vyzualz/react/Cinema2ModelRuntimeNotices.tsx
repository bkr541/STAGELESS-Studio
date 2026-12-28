import { useEffect, useState } from 'react'
import type { Cinema2Runtime } from '../cinema2/runtime/Cinema2Runtime'
import { isCinema2UserModelPreparationDiagnostic } from '../cinema2/model/Cinema2UserModelPreviewPatterns'
import { noticeObject } from '../../../lib/noticeIdentity'
import type { Cinema2UserModelSlotSnapshot } from '../cinema2/model/Cinema2UserModelSlot'
import { MediaNoticeCard } from '../media/MediaNoticeCard'
import { modelEffectNotice, sceneModelNotShownNotice } from '../media/modelNotices'

type ModelNotice = { code: string; message: string; subject?: string }

/** One stage-owned copy of each live model diagnostic, independent of the selected workspace tabs. */
export function Cinema2ModelRuntimeNotices({ runtime }: { runtime: Cinema2Runtime | null }) {
  const [snapshot, setSnapshot] = useState<{ runtime: Cinema2Runtime; notices: ModelNotice[] } | null>(null)
  useEffect(() => {
    if (!runtime) return
    const update = () => {
      const unique = new Map<string, ModelNotice>()
      for (const module of runtime.getModuleRuntimeSnapshot().modules) for (const diagnostic of module.diagnostics) {
        if (!diagnostic.code.startsWith('CINEMA2_USER_MODEL_') || diagnostic.code === 'CINEMA2_USER_MODEL_LOADING') continue
        const model = (module.inspection as { userModel?: Cinema2UserModelSlotSnapshot } | undefined)?.userModel
        const subject = /^Model (?:“[^”]+”|\S+) \(v\d+\): /.test(diagnostic.message) ? undefined : model && model.binding !== 'default-model'
          ? noticeObject('Model', model.modelName, model.binding)
          : module.moduleId ? noticeObject('Module', undefined, module.moduleId) : undefined
        unique.set(JSON.stringify([diagnostic.code, diagnostic.message, subject]), { code: diagnostic.code, message: diagnostic.message, subject })
      }
      const notices = [...unique.values()]
      setSnapshot(previous => previous?.runtime === runtime && JSON.stringify(previous.notices) === JSON.stringify(notices) ? previous : { runtime, notices })
    }
    update()
    const timer = setInterval(update, 500)
    return () => clearInterval(timer)
  }, [runtime])
  return <>{snapshot?.runtime === runtime && snapshot?.notices.map(notice => {
    // An effect limitation keeps the item in front of the message; a model that is not shown has it in the title.
    const limited = isCinema2UserModelPreparationDiagnostic(notice.code)
    return <MediaNoticeCard
      key={JSON.stringify([notice.code, notice.message, notice.subject])}
      notice={limited ? modelEffectNotice(notice.code, notice.message) : sceneModelNotShownNotice(notice.message, notice.subject)}
      subject={limited ? notice.subject : undefined}
    />
  })}</>
}

import { AppIcon } from '../../../shared/icons/AppIcon'
import { Collapsible, ToggleRow } from '../ReactControlRows'

/**
 * The Design tab's Master Controls group. Every scene in every engine has one, with its own BPM Sync toggle.
 * `bpmSync: null` is a scene that only shows media: the toggle is drawn greyed out, because nothing in it can follow a tempo.
 */
export function MasterControlsGroup({ bpmSync }: {
  bpmSync: { value: boolean; onChange: (value: boolean) => void } | null
}) {
  return (
    <Collapsible label="Master Controls" icon={<AppIcon kind="sliders" size={15} color="currentColor" />} defaultOpen>
      {bpmSync
        ? <ToggleRow label="BPM Sync" value={bpmSync.value} onChange={bpmSync.onChange} />
        : <NothingToSyncRow />}
    </Collapsible>
  )
}

export function NothingToSyncRow() {
  return (
    <ToggleRow
      label="BPM Sync"
      labelAccessory={<span className="rv-ctrl-note">Nothing to sync</span>}
      value={false}
      onChange={() => {}}
      disabled
      title="Nothing in this scene moves to a tempo."
    />
  )
}

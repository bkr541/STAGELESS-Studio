import type { Cinema2CompiledParameterDefinition } from './Cinema2ParameterSchema'

/** A preset's Master Controls BPM Sync toggle. The greyed-out one on a still scene is not one: it has nothing to switch. */
export function isCinema2BpmSyncToggle(definition: Readonly<Pick<Cinema2CompiledParameterDefinition, 'type' | 'metadata' | 'label' | 'designParentGroup'>>): boolean {
  return definition.type === 'boolean' && definition.designParentGroup === 'master-controls'
    && definition.label === 'BPM Sync' && definition.metadata?.nothingToSync !== true
}

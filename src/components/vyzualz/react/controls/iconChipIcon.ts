import { Children, isValidElement, type ReactNode } from 'react'
import type { AppIconKind } from '../../../shared/icons/AppIcon'

/**
 * Icon Chips are icon-only. Most call sites name their icon; the rest give only a label, and the icon is chosen from it here
 * (first matching rule wins). The label stays as the chip's tooltip and accessible name, so nothing is lost for assistive tech.
 * A label that matches nothing gets the generic "more" glyph; a call site can always pass its own `icon`.
 */
const RULES: readonly (readonly [RegExp, AppIconKind])[] = [
  [/^\s*(cancel|no|close|dismiss|not now|skip|nevermind)\b/i, 'close'],
  [/\b(yes|confirm|done|ok|apply|accept|keep)\b/i, 'check'],
  [/\bdisconnect\b/i, 'off'],
  [/\bcamera\b/i, 'camera'],
  [/\b(connect|cast)\b/i, 'cast'],
  [/\b(delete|remove|discard)\b/i, 'delete'],
  [/\b(duplicate|copy|clone)\b/i, 'copy'],
  [/\bsave as\b/i, 'saveAs'],
  [/\bsav(e|ing)\b/i, 'save'],
  [/\bundo\b/i, 'undo'],
  [/\bredo\b/i, 'redo'],
  [/\b(retry|retrying|try again|re-?analy[sz]e|refresh|reload|pair again|restart|use server)\b/i, 'sync'],
  [/\b(reset|restore|revert)\b/i, 'rotateLeft'],
  [/\bclear\b/i, 'clearAll'],
  [/\bimport\b/i, 'fileImport'],
  [/\bupload\b/i, 'upload'],
  [/\b(download|export)\b/i, 'download'],
  [/\b(split|merge)\b/i, 'split'],
  [/\brotate\b/i, 'rotateRight'],
  [/\bmirror\b/i, 'mirror'],
  [/\bflip\b/i, 'flipHorizontal'],
  [/\b(generate|extract|extraction|convert|recipes?)\b/i, 'wand'],
  [/\b(add|create|new|invite|load more|more)\b/i, 'plus'],
  [/\b(edit|rename)\b/i, 'edit'],
  [/\b(track|audio|song)\b/i, 'audioTrack'],
  [/\b(media|image|photo|logo|artwork)\b/i, 'image'],
  [/\b(open|browse|library|manage|choose)\b/i, 'folder'],
  [/\b(view|review|preview|show|recommended)\b/i, 'eye'],
  [/\b(configure|settings?|setup)\b/i, 'settings'],
  [/\b(group|ungroup)\b/i, 'layers'],
  [/\b(enable|disable|select|all)\b/i, 'checklist'],
  [/\bnext\b/i, 'next'],
  [/\b(back|previous)\b/i, 'left'],
  [/\b(play|start)\b/i, 'play'],
  [/\b(use|make active|primary|default|disabled)\b/i, 'check'],
]

export const GENERIC_ICON_CHIP_ICON: AppIconKind = 'more'

export function iconChipIconKind(label: string): AppIconKind {
  return RULES.find(([pattern]) => pattern.test(label))?.[1] ?? GENERIC_ICON_CHIP_ICON
}

/** The plain text a chip's children render, for its tooltip and accessible name. */
export function iconChipLabelText(children: ReactNode): string {
  let text = ''
  Children.forEach(children, child => {
    if (typeof child === 'string' || typeof child === 'number') text += child
    else if (isValidElement(child)) text += iconChipLabelText((child.props as { children?: ReactNode }).children)
  })
  return text.replace(/\s+/g, ' ').trim()
}

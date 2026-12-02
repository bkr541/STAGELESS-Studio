import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BRAND_NAME } from '../../../../brand'
import { StagelessLinkWindow } from './StagelessLinkWindow'

export const STAGELESS_LINK_POPUP_NAME = 'drmvyz-stageless-link'
const POPUP_FEATURES = 'width=1280,height=860,menubar=no,toolbar=no,location=no,status=no'

function cloneAppStylesInto(targetDocument: Document) {
  document.querySelectorAll('link[rel="stylesheet"], style').forEach(node => { targetDocument.head.appendChild(node.cloneNode(true)) })
  const sourceRoot = document.documentElement
  for (const attribute of ['data-theme', 'data-brand-accent', 'data-accent-color']) {
    const value = sourceRoot.getAttribute(attribute)
    if (value) targetDocument.documentElement.setAttribute(attribute, value)
  }
  targetDocument.documentElement.style.cssText = sourceRoot.style.cssText
}

/** Opens the STAGELESS Link window as an external window (the same way as the Track Timeline Visualizer) and renders the mirror into it. */
export function StagelessLinkModal({ onClose }: { onClose: () => void }) {
  const [container, setContainer] = useState<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const popup = window.open('', STAGELESS_LINK_POPUP_NAME, POPUP_FEATURES)
    if (!popup) {
      // The window was refused (a pop-up blocker, or a main process that predates the STAGELESS Link window rule). Say so instead of failing silently.
      console.warn('STAGELESS Link: the window could not be opened. Restart the desktop app if its main process is older than this feature.')
      onCloseRef.current(); return
    }
    popup.document.title = `${BRAND_NAME} — STAGELESS Link`
    const { documentElement, body } = popup.document
    documentElement.style.background = 'var(--color-background, #090d0f)'
    documentElement.style.height = '100%'
    documentElement.style.overflow = 'hidden'
    Object.assign(body.style, { margin: '0', width: '100%', height: '100%', minHeight: '0', overflow: 'hidden' })
    cloneAppStylesInto(popup.document)
    const root = popup.document.createElement('div')
    root.className = 'sl-popup-root'
    body.appendChild(root)
    setContainer(root)
    const handleUnload = () => onCloseRef.current()
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') popup.close() }
    popup.addEventListener('beforeunload', handleUnload)
    popup.addEventListener('keydown', handleKeyDown)
    return () => {
      popup.removeEventListener('beforeunload', handleUnload)
      popup.removeEventListener('keydown', handleKeyDown)
      setContainer(null)
      if (!popup.closed) popup.close()
    }
  }, [])

  return container ? createPortal(<StagelessLinkWindow />, container) : null
}

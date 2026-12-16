import { Fragment, useEffect, useRef } from 'react'
import { BRAND_NAME } from '../../brand'
import { BETA_CONTACT_EMAIL, BETA_TERMS_SECTIONS, BETA_TERMS_VERSION } from './betaTerms'

/**
 * The private beta's Terms of Service and Privacy Notice, opened from the sign-up form. The text lives in betaTerms.ts.
 */
export function BetaTermsDialog({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="auth-terms-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
      <section className="auth-terms" role="dialog" aria-modal="true" aria-labelledby="auth-terms-title">
        <header className="auth-terms-header">
          <h2 id="auth-terms-title">{BRAND_NAME} Beta Terms &amp; Privacy</h2>
          <p className="auth-terms-version">Version {BETA_TERMS_VERSION} · Private beta</p>
        </header>
        <div className="auth-terms-body">
          {BETA_TERMS_SECTIONS.map(section => (
            <Fragment key={section.heading}>
              <h3>{section.heading}</h3>
              {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            </Fragment>
          ))}
          {BETA_CONTACT_EMAIL && (<><h3>Contact</h3><p>Questions about your data or these terms: <a href={`mailto:${BETA_CONTACT_EMAIL}`}>{BETA_CONTACT_EMAIL}</a>.</p></>)}
        </div>
        <footer className="auth-terms-footer">
          <button ref={closeRef} type="button" className="auth-submit" onClick={onClose}>Close</button>
        </footer>
      </section>
    </div>
  )
}

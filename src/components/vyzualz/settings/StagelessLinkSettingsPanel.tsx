import { useEffect, useState } from 'react'
import { AppIcon } from '../../shared/icons/AppIcon'
import { ToggleRow } from '../react/ReactControlRows'
import { DjSoftwareSettingsPanel } from './DjSoftwareSettingsPanel'
import { refreshRekordboxLinkTestLog, setRekordboxLinkTestLog, useRekordboxLinkStore } from '../../../features/stagelessLink/rekordboxLinkStore'
import { useStagelessLinkIntegrationEnabled, writeStagelessLinkIntegrationEnabled, useShowRekordboxDecks, writeShowRekordboxDecks } from '../../../features/stagelessLink/stagelessLinkSettings'

type LinkSection = 'dj-software' | 'integration'

/** STAGELESS Link settings: a column of options beside the selected option's detail, laid out like Brand Kit's library and detail. */
export function StagelessLinkSettingsPanel() {
  const [section, setSection] = useState<LinkSection>('dj-software')
  const integration = useStagelessLinkIntegrationEnabled()
  const showDecks = useShowRekordboxDecks()
  const testLogAvailable = useRekordboxLinkStore(store => store.testLogAvailable)
  const testLogActive = useRekordboxLinkStore(store => store.testLogActive)
  useEffect(() => { void refreshRekordboxLinkTestLog() }, [])
  const options: Array<{ id: LinkSection; label: string }> = [
    { id: 'dj-software', label: 'DJ Software' },
    { id: 'integration', label: 'Integration' },
  ]
  return (
    <div className="bk-settings bk-settings--library vsm-link-settings">
      <section className="bk-library" aria-labelledby="vsm-link-heading">
        <div className="bk-library-heading">
          <h2 id="vsm-link-heading" className="vsm-settings-group-title">
            <AppIcon kind="stagelessLink" size={15} color="currentColor" />
            STAGELESS Link
          </h2>
        </div>
        <nav className="vsm-link-nav" aria-label="STAGELESS Link options">
          {options.map(option => (
            <button
              key={option.id}
              type="button"
              className={`vsm-nav-item${section === option.id ? ' vsm-nav-item--active' : ''}`}
              aria-current={section === option.id ? 'true' : undefined}
              onClick={() => setSection(option.id)}
            >{option.label}</button>
          ))}
        </nav>
      </section>
      <section className="bk-detail" aria-label={options.find(option => option.id === section)?.label}>
        <div className="vsm-link-detail-scroll">
          {section === 'dj-software' && <DjSoftwareSettingsPanel />}
          {section === 'integration' && (
            <div className="vsm-settings-group">
              <div className="vsm-settings-group-heading">
                <div>
                  <h2>Integration</h2>
                  <p>Gate for the Rekordbox integration. While off, the STAGELESS Link window, its dock key and its Audio Source option and Rekordbox Decks tab are hidden and STAGELESS does not read Rekordbox.</p>
                </div>
              </div>
              <ToggleRow
                id="vsm-link-integration"
                label="Rekordbox Integration"
                value={integration}
                onChange={writeStagelessLinkIntegrationEnabled}
              />
              <ToggleRow
                id="vsm-link-show-decks"
                label="Show Rekordbox decks"
                description="Show live Rekordbox deck information beside Performance Pads in React."
                value={showDecks}
                disabled={!integration}
                onChange={writeShowRekordboxDecks}
              />
              {testLogAvailable && (
                <ToggleRow
                  id="vsm-link-test-log"
                  label="Record test log"
                  description="For testing: the app was started to record, so each Rekordbox reading (and, in a discovery run, everything Rekordbox exposes to Accessibility) is being written to files on this computer. Turn this off to pause it."
                  value={testLogActive}
                  disabled={!integration}
                  onChange={value => void setRekordboxLinkTestLog(value)}
                />
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

import React from 'react';
import {
  setCompanionPreference, setNoticeFrequency, useCompanionPreferences, useNoticeFrequency,
} from './preferences';
import './seraphina.css';

export function CompanionSettings() {
  const settings = useCompanionPreferences();
  const frequency = useNoticeFrequency();
  return <fieldset className="seraphina-settings">
    <legend>Seraphina</legend>
    <label><input type="checkbox" checked={settings.enabled}
      onChange={event => setCompanionPreference('enabled', event.currentTarget.checked)} /> Companion</label>
    <label><input type="checkbox" checked={settings.animation}
      onChange={event => setCompanionPreference('animation', event.currentTarget.checked)} /> Character animations</label>
    <label><input type="checkbox" checked={settings.tutorials}
      onChange={event => setCompanionPreference('tutorials', event.currentTarget.checked)} /> Tutorials and tips</label>
    <label className="seraphina-frequency">Live notice frequency
      <select value={frequency} onChange={event => setNoticeFrequency(event.currentTarget.value === 'important' ? 'important' : 'standard')}>
        <option value="standard">Standard</option>
        <option value="important">Important only</option>
      </select>
    </label>
    <a className="seraphina-gallery-link" href={`${import.meta.env.BASE_URL}#seraphina`} target="_blank" rel="noopener">
      Expression gallery <span aria-hidden="true">↗</span>
    </a>
  </fieldset>;
}

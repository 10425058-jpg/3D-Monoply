import React from 'react';
import { matchModeIds, matchModes } from '../../../backend/src/matchConfig';

export function MatchModeOptions() {
  return <>{matchModeIds.map(mode => <option key={mode} value={mode}>
    {matchModes[mode].label}{mode === 'quick' ? ' · 5 minutes' : mode === 'standard' ? ' · 10 minutes' : ''}
  </option>)}</>;
}

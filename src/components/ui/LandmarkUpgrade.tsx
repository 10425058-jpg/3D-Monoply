import React, { useId } from 'react';
import { Castle } from 'lucide-react';
import { landmarkCost } from '../../game/soloRules';

export function LandmarkUpgrade({ name, level, unavailable, onUpgrade }: {
  name: string; level: number; unavailable?: string; onUpgrade: () => void;
}) {
  const statusId = useId();
  const maximum = level >= 5;
  return <section className="landmark-upgrade" aria-label={`${name}'s landmark`}>
    <div className="landmark-heading"><Castle size={16} aria-hidden="true" /><strong>Landmark · Level {level}/5</strong></div>
    <p className="landmark-income">GO income <b>${200 + level * 50}</b></p>
    {!maximum && <p>Next level earns ${250 + level * 50} on GO (+$50).</p>}
    <button className="royal-action" disabled={!!unavailable || maximum} aria-describedby={statusId}
      onClick={event => { if (event.detail <= 1) onUpgrade(); }}>
      {maximum ? 'Maximum level' : `Upgrade for $${landmarkCost(level).toLocaleString()}`}
    </button>
    <p id={statusId} role="status">{unavailable || 'Available before rolling or at the end of your turn.'}</p>
  </section>;
}

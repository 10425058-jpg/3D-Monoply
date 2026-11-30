import React from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { RoyalButton, RoyalModal, RoyalPresence } from './RoyalUI';

export type Rule = readonly [title: string, description: string];

export function RulesModal({ isOpen, description, rules, onClose }: {
  isOpen: boolean; description: string; rules: readonly Rule[]; onClose: () => void;
}) {
  return <RoyalPresence>{isOpen && (
    <RoyalModal key="rules" title="How to play" titleId="rules-title" icon={BookOpen} className="rules-modal"
      onClose={onClose} closeLabel="Close rules" dismissOnBackdrop description={description}
      footer={<RoyalButton variant="primary" onClick={onClose}>Back to the board <ArrowRight size={16} /></RoyalButton>}>
      <div className="rule-list">{rules.map(([title, text], index) =>
        <div key={title}><span>{String(index + 1).padStart(2, '0')}</span><p><strong>{title}</strong>{text}</p></div>
      )}</div>
    </RoyalModal>
  )}</RoyalPresence>;
}

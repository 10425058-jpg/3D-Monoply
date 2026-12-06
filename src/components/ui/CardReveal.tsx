import React, { useState } from 'react';
import { RoyalArt, RoyalButton, RoyalModal } from './RoyalUI';
import { ArrowRight, Banknote, CircleHelp, DoorClosed, Hammer, KeyRound, PackageOpen, Signpost, Users } from 'lucide-react';
import type { CardActionType, DeckCard } from '../../types/game';
import { BOARD_SPACES, DECK_NAMES } from '../../data/boardData';
import { useMotionPreferences } from '../../presentation/useMotionPreferences';
import { dialogueVariant } from '../../companion/dialogue';
import { useCompanionPreferences } from '../../companion/preferences';
import { previewCardReaction } from '../../companion/reactions';
import { SeraphinaLine } from '../../companion/SeraphinaDialogue';

const effects: Record<CardActionType, { label: string; Icon: typeof Banknote }> = {
  collect: { label: 'Bank reward', Icon: Banknote },
  pay: { label: 'Bank payment', Icon: Banknote },
  move_to: { label: 'Move to another space', Icon: Signpost },
  move_relative: { label: 'Change position', Icon: Signpost },
  nearest_utility: { label: 'Nearest utility', Icon: Signpost },
  nearest_railroad: { label: 'Nearest railroad', Icon: Signpost },
  go_to_jail: { label: 'Go to the ' + BOARD_SPACES[10].name, Icon: DoorClosed },
  get_out_of_jail: { label: 'Keep this pardon for later', Icon: KeyRound },
  repairs: { label: 'Property repairs', Icon: Hammer },
  pay_each_player: { label: 'Pay the other players', Icon: Users },
  collect_from_each_player: { label: 'Collect from the other players', Icon: Users },
};

function CardFace({ card }: { card: DeckCard }) {
  const { label, Icon } = effects[card.actionType];
  const tone = ['collect', 'collect_from_each_player', 'get_out_of_jail'].includes(card.actionType) ? 'emerald' :
    ['pay', 'pay_each_player', 'repairs', 'go_to_jail'].includes(card.actionType) ? 'ruby' : 'gold';
  return <article className="card-parchment"><h3>{card.title}</h3><p>{card.description}</p>
    <span className="card-effect" data-tone={tone}><Icon size={17} aria-hidden="true" />{label}</span>
  </article>;
}

export function CardReveal({ deck, card, player, onDraw, onResolve, disabled, feedback }: {
  deck: DeckCard['deck'];
  card: DeckCard | null;
  player?: string;
  onDraw: () => void;
  onResolve: () => void;
  disabled?: boolean;
  feedback?: React.ReactNode;
}) {
  const { reducedMotion } = useMotionPreferences();
  const settings = useCompanionPreferences();
  const [turned, setTurned] = useState(!!card);
  const revealed = !!card && (turned || reducedMotion);
  const flipping = !!card && !revealed;
  const chance = deck === 'chance';
  const DeckIcon = chance ? CircleHelp : PackageOpen;
  const reaction = revealed && settings.enabled ? previewCardReaction(card) : undefined;
  return <RoyalModal title={DECK_NAMES[deck]} icon={chance ? CircleHelp : PackageOpen}
    priority="decision" tone={chance ? 'gold' : 'teal'} className={`card-reveal card-reveal-backdrop deck-${deck}`}
    description={revealed ? undefined : 'Draw a card to continue your turn.'}
    footer={<RoyalButton key={revealed ? 'confirm' : 'draw'} variant="primary" className="modal-primary"
      disabled={flipping || disabled} onClick={event => { if (event.detail <= 1) (revealed ? onResolve : onDraw)(); }}>
      {revealed ? 'Confirm' : flipping ? 'Drawing card…' : 'Draw Card'} <ArrowRight size={16} aria-hidden="true" />
    </RoyalButton>}>
    <div className="card-spread" aria-live="polite" aria-busy={flipping}>
      <RoyalArt prop={deck} />
      {revealed ? <CardFace card={card} /> : <div className="card-back" data-flipping={flipping || undefined}
        onAnimationEnd={event => { if (event.target === event.currentTarget && flipping) setTurned(true); }}
        aria-hidden="true">
        <DeckIcon size={56} strokeWidth={1.4} />
      </div>}
      {revealed && player && <p className="card-drawer">{player} drew this card</p>}
      {card && reaction && <SeraphinaLine reaction={reaction} variant={dialogueVariant(reaction.topic, card.id)}
        animated={settings.animation && !reducedMotion} />}
    </div>
    {feedback}
  </RoyalModal>;
}

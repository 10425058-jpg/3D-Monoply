import React, { memo } from 'react';
import { motion, useIsPresent } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { dialogue, dialogueParts, type DialogueFacts, type Expression } from './dialogue';
import type { CompanionViewer, Reaction } from './reactions';
import './seraphina.css';

type MotionFrame = 'happy-blink' | 'happy-flutter' | 'clap-open';
export const spriteUrl = (pose: Expression | MotionFrame) =>
  `${import.meta.env.BASE_URL}assets/seraphina/${pose}.webp`;

const warmed = new Set<string>();
export function preloadExpressions() {
  const warm = () => {
    for (const pose of ['welcome', 'pointing', 'happy', 'worried', 'celebration'] as const) {
      if (warmed.has(pose)) continue;
      warmed.add(pose);
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = spriteUrl(pose);
    }
  };
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(warm);
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(warm, 500);
  return () => clearTimeout(id);
}

const magic = new Set<Expression>(['excited', 'celebration', 'proud', 'surprised', 'dance', 'triumphant']);
const frameLoaded = (event: React.SyntheticEvent<HTMLImageElement>) => { event.currentTarget.dataset.ready = 'true'; };

export const SeraphinaPortrait = memo(function SeraphinaPortrait({ pose, animated, applause = false, sparkles = false }: {
  pose: Expression; animated: boolean; applause?: boolean; sparkles?: boolean;
}) {
  const blink = animated && pose === 'happy';
  const clap = animated && (pose === 'celebration' || applause);
  return <div className="seraphina-portrait" data-pose={pose} data-motion={animated || undefined} aria-hidden="true">
    {animated && (sparkles || magic.has(pose)) && <span className="seraphina-magic">
      <i /><i /><i /><i /><i />
    </span>}
    <div className="seraphina-float">
      <img src={spriteUrl(pose)} alt="" decoding="async" width="320" height="320" draggable={false} />
      {blink && <>
        <img className="seraphina-blink" src={spriteUrl('happy-blink')} alt="" decoding="async" onLoad={frameLoaded} />
        <img className="seraphina-flutter" src={spriteUrl('happy-flutter')} alt="" decoding="async" onLoad={frameLoaded} />
      </>}
      {clap && <span className={applause ? 'seraphina-applause' : 'seraphina-clap'}>
        {applause && <img src={spriteUrl('celebration')} alt="" decoding="async" />}
        <img className="seraphina-hands" src={spriteUrl('clap-open')} alt="" decoding="async" onLoad={frameLoaded} />
      </span>}
    </div>
  </div>;
});

export function tutorialSteps(viewer: CompanionViewer) {
  const player = viewer.name === 'You' ? 'Your Majesty' : viewer.name;
  return [
    { heading: 'Welcome to the kingdom', expression: 'welcome',
      template: 'Welcome, {player}! I’m Seraphina. I can guide you through your first trip around the board.',
      facts: { player } },
    { heading: 'Roll and claim a deed', expression: 'pointing',
      template: 'On your turn, select *Roll Dice*. If you land on an unowned deed, check the price before you buy or pass.' },
    { heading: 'Look after your treasury', expression: 'thinking',
      template: viewer.mode === 'arcade'
        ? 'Keep cash for rent. When *Upgrade* is available on a street, compare the cost with the rent the next stage earns.'
        : viewer.mode === 'classic'
          ? 'Keep cash for rent. When you own a full color group, you can *build evenly* across its streets.'
          : 'Keep cash for rent. *Match Activity* shows who paid, who received the money, and what the cards did.' },
  ] as const;
}
export type TutorialStep = ReturnType<typeof tutorialSteps>[number];

export interface NotificationVoice {
  reaction: Reaction;
  variant: number;
  animated: boolean;
}

function Narration({ reaction, variant, step }: Pick<NotificationVoice, 'reaction' | 'variant'> & { step?: TutorialStep }) {
  const template = step?.template ?? dialogue[reaction.topic][variant];
  const facts: DialogueFacts = step ? 'facts' in step ? step.facts : {} : reaction.facts;
  return <div className="seraphina-copy" role={step ? 'status' : undefined} aria-atomic={step ? true : undefined}>
    {step && <h2 className="royal-notification-title">{step.heading}</h2>}
    <p>{dialogueParts(template, facts).map(({ text, emphasis }, index) =>
      emphasis ? <strong key={index}>{text}</strong> : <React.Fragment key={index}>{text}</React.Fragment>)}</p>
  </div>;
}

/** One surface for the event, its presenter, and its original details. */
export function RoyalNotification({ voice, heading, children, controls, embedded, mode, step }: {
  voice?: NotificationVoice; heading?: React.ReactNode; children?: React.ReactNode; controls?: React.ReactNode;
  embedded?: boolean; mode?: 'compact' | 'standard' | 'tutorial' | 'feedback'; step?: TutorialStep;
}) {
  const pose = step?.expression ?? voice?.reaction.expression;
  return <div className={voice ? 'royal-notification seraphina-dialogue' : 'royal-notification'}
    data-mode={mode} data-expression={pose} data-topic={voice?.reaction.topic} data-tone={voice?.reaction.tone}
    data-embedded={embedded || undefined}>
    {voice && pose && <div className="royal-notification-presenter">
      <SeraphinaPortrait key={pose} pose={pose} animated={voice.animated}
        applause={voice.reaction.topic === 'upgrade' || voice.reaction.topic === 'landmark'}
        sparkles={voice.reaction.tone === 'positive'} />
      <span className="royal-notification-nameplate">Seraphina</span>
    </div>}
    <div className="royal-notification-main">
      {heading}
      {voice && <Narration {...voice} step={step} />}
      {children}
    </div>
    {controls}
  </div>;
}

interface DialogueProps extends NotificationVoice {
  embedded?: boolean;
  onDismiss: () => void;
  onFocusChange?: (focused: boolean) => void;
  tutorial?: { step: TutorialStep; index: number; count: number; onNext: () => void };
}

export function SeraphinaDialogue({ reaction, variant, animated, embedded, onDismiss, onFocusChange, tutorial }: DialogueProps) {
  const present = useIsPresent();
  const mode = tutorial ? 'tutorial' : reaction.priority > 1 ? 'standard' : 'compact';
  const last = !!tutorial && tutorial.index === tutorial.count - 1;
  return <motion.article className="seraphina-cue"
    aria-label={tutorial ? 'Seraphina’s tutorial' : 'Seraphina'} aria-live={tutorial ? undefined : 'polite'}
    aria-hidden={!present || undefined} style={{ pointerEvents: present ? undefined : 'none' }}
    initial={animated ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: animated ? 6 : 0 }} transition={{ duration: animated ? .19 : 0 }}
    onFocusCapture={() => onFocusChange?.(true)}
    onBlurCapture={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) onFocusChange?.(false);
    }}
    onKeyDown={event => {
      if (tutorial && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }
    }}>
    <RoyalNotification voice={{ reaction, variant, animated: animated && present }} step={tutorial?.step}
      mode={mode} embedded={embedded} controls={!tutorial && !embedded && <button type="button" className="royal-notification-close seraphina-dismiss"
        aria-label="Dismiss Seraphina" disabled={!present} onClick={onDismiss}><X size={16} aria-hidden="true" /></button>}>
      {tutorial && <div className="seraphina-tutorial-actions">
        <span className="seraphina-step">{tutorial.index + 1} / {tutorial.count}</span>
        <button type="button" className="seraphina-skip" disabled={!present} onClick={onDismiss}>Skip tour</button>
        <button type="button" className="seraphina-next" disabled={!present} onClick={tutorial.onNext}>
          {last ? 'Done' : 'Next'} <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>}
    </RoyalNotification>
  </motion.article>;
}

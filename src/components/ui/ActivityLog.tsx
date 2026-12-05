import { BOARD_SPACES, DECK_NAMES } from '../../data/boardData';
import React, { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { dialogueVariant } from '../../companion/dialogue';
import { finishTutorial, hasSeenTutorial, setNoticeFrequency, useCompanionPreferences, useNoticeFrequency } from '../../companion/preferences';
import { reactionFor, speak, type CompanionCue, type CompanionViewer, type Reaction } from '../../companion/reactions';
import { preloadExpressions, SeraphinaDialogue, tutorialSteps } from '../../companion/SeraphinaDialogue';
import {
  ArrowDownUp, ArrowRight, Banknote, Building2, ChevronDown, Coins, Crown, Dice5, DoorClosed,
  Flag, Gavel, Hammer, Handshake, Landmark, List, LockKeyhole, MapPin, ScrollText, TrainFront, Trophy, Wifi, X,
} from 'lucide-react';
import {
  ACTIVITY_FILTERS, activityActors, activityNoticePriority, isCenterActivityNotice, matchesActivityFilter,
  type ActivityActor, type ActivityFilter, type ActivityKind, type ActivityTransfer, type MatchActivityEvent, type NoticeFrequency,
} from '../../game/matchActivity';
import { useMotionPreferences } from '../../presentation/useMotionPreferences';
import type { DeckCard, Player } from '../../types/game';
import { RoyalArt, useRoyalModalElement } from './RoyalUI';
import './match-activity.css';

const icons: Record<ActivityKind, typeof Coins> = {
  roll: Dice5, land: MapPin, turn: Flag, go: Flag, rent: Coins, purchase: Handshake, upgrade: Hammer,
  sale: Building2, tax: Banknote, card: ScrollText, auction: Gavel, trade: ArrowDownUp, mortgage: Landmark,
  bail: Coins, jail: DoorClosed, bankruptcy: Landmark, victory: Trophy, landmark: Crown, railroad: TrainFront,
  money: Coins, connection: Wifi, match: Flag,
};

interface ActivityProps {
  events: readonly MatchActivityEvent[];
  matchId: string;
  layout?: 'solo' | 'embedded';
}

interface NoticeProps extends Pick<ActivityProps, 'events' | 'matchId'> {
  draw?: { id: number; card: DeckCard; player: Pick<Player, 'id' | 'name' | 'color' | 'isAI'> };
  paused?: boolean;
  animating?: boolean;
  animatedCardId?: string;
  viewer?: CompanionViewer;
  companionReady?: boolean;
  welcome?: boolean;
  opening?: boolean;
  cue?: CompanionCue;
}

type NoticeContent = Pick<MatchActivityEvent, 'kind' | 'title' | 'card' | 'actor' | 'details' | 'transfers' | 'amount' | 'emphasis' | 'counterparty' | 'previousLevel' | 'level'>;
type SpokenNotice = { reaction: Reaction; variant: number };
type QueuedNotice = {
  id: string; content: NoticeContent; centered: boolean; priority: number; waiting?: boolean;
  voice?: SpokenNotice; addedAt?: number;
};
type LiveNotice = { id: string; priority: number; notice?: QueuedNotice; voice?: SpokenNotice; host?: Element | null; tutorial: boolean };

const money = (amount: number) => `$${amount.toLocaleString('en-US')}`;
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

function ActorSeal({ actor, kind }: { actor?: ActivityActor; kind: ActivityKind }) {
  const Icon = icons[kind];
  if (!actor) return <span className="activity-seal" aria-hidden="true"><Icon size={17} /></span>;
  return <span className="activity-seal has-actor" style={{ '--actor-color': actor.color } as React.CSSProperties} aria-hidden="true">
    {Array.from(actor.name)[0]?.toLocaleUpperCase()}
  </span>;
}

function ActivityTitle({ title }: { title: string }) {
  return <>{title.split(/(\$[\d,]+)/g).map((part, index) => index % 2 ? <b key={index}>{part}</b> : part)}</>;
}

function TransferLine({ transfer }: { transfer: ActivityTransfer }) {
  return <div className="activity-transfer">
    <span><strong>{transfer.from?.name ?? 'Bank'}</strong><small>−{money(transfer.amount)}{transfer.fromBalance !== undefined && ` · ${money(transfer.fromBalance)} left`}</small></span>
    <ArrowRight size={13} aria-label="paid to" />
    <span><strong>{transfer.to?.name ?? 'Bank'}</strong><small>+{money(transfer.amount)}{transfer.toBalance !== undefined && ` · ${money(transfer.toBalance)} balance`}</small></span>
  </div>;
}

function ActivityRow({ event, newest }: { event: MatchActivityEvent; newest: boolean }) {
  const Icon = icons[event.kind];
  const time = event.timestamp ? new Date(event.timestamp) : undefined;
  const hasDetails = !!(event.card || event.details?.length || event.transfers?.length);
  return <li className="match-activity-row" data-activity-kind={event.kind} data-newest={newest || undefined} data-emphasis={event.emphasis}>
    <ActorSeal actor={event.actor} kind={event.kind} />
    <div className="activity-row-copy">
      <span className="activity-row-title">{event.actor && <Icon size={15} aria-hidden="true" />}<strong><ActivityTitle title={event.title} /></strong></span>
      <div className="activity-row-meta">
        {event.turn !== undefined && <span>Turn {event.turn}</span>}
        {time && Number.isFinite(time.valueOf()) && <time dateTime={event.timestamp}>{clock.format(time)}</time>}
        {newest && <span className="activity-latest">Latest</span>}
      </div>
      {hasDetails && <details className="activity-event-details">
        <summary aria-label={`Details for ${event.title}`}>Details</summary>
        {event.card && <p><strong>{event.card.title}</strong><br />{event.card.instruction}</p>}
        {event.details?.map((detail, index) => <p key={index}>{detail}</p>)}
        {event.transfers?.map((transfer, index) => <TransferLine key={index} transfer={transfer} />)}
      </details>}
    </div>
  </li>;
}

function ActivityPanel({ events, layout = 'solo' }: ActivityProps) {
  const [open, setOpen] = useState(() => layout === 'solo' && window.matchMedia('(min-width: 1200px) and (min-height: 640px)').matches);
  const [filter, setFilter] = useState<ActivityFilter>('All');
  const [playerId, setPlayerId] = useState('');
  const [following, setFollowing] = useState(true);
  const frequency = useNoticeFrequency();
  const list = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const labelId = useId();
  const panelId = useId();

  const players = useMemo(() => {
    const byId = new Map(events.flatMap(activityActors).map(actor => [actor.id, actor]));
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [events]);
  const selectedPlayer = players.some(player => player.id === playerId) ? playerId : '';
  const shown = useMemo(() => events.filter(event => matchesActivityFilter(event, filter, selectedPlayer)).reverse(), [events, filter, selectedPlayer]);

  useLayoutEffect(() => {
    if (open && following && list.current) list.current.scrollTop = 0;
  }, [open, following, shown]);

  return <aside className={`match-activity match-activity--${layout}`} aria-labelledby={labelId} onKeyDown={event => {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
    toggle.current?.focus();
  }}>
    <h2 id={labelId}>
      <button ref={toggle} type="button" className="match-activity-toggle" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}>
        <List size={19} aria-hidden="true" /><span>Match Activity</span><ChevronDown size={17} aria-hidden="true" />
      </button>
    </h2>
    <div className="match-activity-body" id={panelId} hidden={!open}>
      <div className="activity-controls">
        <div className="activity-filters" role="group" aria-label="Event category">
          {ACTIVITY_FILTERS.map(value => <button type="button" key={value} aria-pressed={value === filter} onClick={() => {
            setFilter(value);
            setFollowing(true);
          }}>{value}</button>)}
        </div>
        <div className="activity-selects">
          <label><span className="sr-only">Filter by player</span><select value={selectedPlayer} onChange={event => {
            setPlayerId(event.target.value);
            setFollowing(true);
          }}>
            <option value="">All players</option>
            {players.map(player => <option key={player.id} value={player.id}>{player.name}</option>)}
          </select></label>
          <label><span className="sr-only">Live notice frequency</span><select value={frequency} onChange={event => setNoticeFrequency(event.target.value as NoticeFrequency)}>
            <option value="standard">Standard notices</option>
            <option value="important">Important only</option>
          </select></label>
        </div>
      </div>
      <div className="activity-scroll" ref={list} tabIndex={0} role="region" aria-label="Match history, latest events first"
        onScroll={event => setFollowing(event.currentTarget.scrollTop < 8)}>
        {shown.length ? <ol>
          {shown.map((event, index) => <ActivityRow key={event.id} event={event} newest={index === 0} />)}
        </ol> : <p className="activity-empty">{events.length ? 'No events match these filters.' : 'Confirmed moves will appear here.'}</p>}
      </div>
      {!following && <button type="button" className="activity-jump" onClick={() => setFollowing(true)}>Jump to latest</button>}
    </div>
  </aside>;
}

export const ActivityLog = memo(function ActivityLog(props: ActivityProps) {
  return <ActivityPanel key={props.matchId} {...props} />;
});

const announcementLabels: Partial<Record<ActivityKind, string>> = {
  rent: 'Rent Paid', jail: BOARD_SPACES[10].name, bankruptcy: 'Bankruptcy', railroad: 'Railroad bonus', upgrade: 'Property milestone', victory: 'Match complete',
};

function ActivityNotice({ notice, close, reduced }: { notice: QueuedNotice; close: () => void; reduced: boolean }) {
  const { content: event, centered } = notice;
  const Icon = icons[event.kind];
  const receipt = event.transfers?.length === 1 && (event.kind === 'purchase' || event.kind === 'rent') ? event.transfers[0] : undefined;
  const reason = receipt?.reason;
  const raid = event.kind === 'railroad' ? event.transfers?.[0] : undefined;
  const heist = raid?.reason === 'Bank heist';
  const auctionWon = event.kind === 'auction' && !!event.transfers?.length;
  const damage = !!raid && !heist && event.level !== undefined && event.previousLevel !== undefined && event.level < event.previousLevel;
  const transferLabel = receipt && `${receipt.from?.name ?? 'Bank'} paid ${money(receipt.amount)} to ${receipt.to?.name ?? 'Bank'}${reason ? ` · ${reason}` : ''}`;
  const closeButton = <button type="button" className="match-notice-close" aria-label="Dismiss live notice" onClick={close}><X size={18} /></button>;
  return <motion.article className={`match-notice${centered ? ' match-notice--center' : ''}${receipt ? ` effect-transaction receipt-${event.kind}` : ''}`}
    data-activity-notice={event.kind} data-deck={event.card?.deck} data-auction-win={auctionWon || undefined}
    data-raid-effect={heist ? 'vault' : damage ? 'damage' : raid ? 'raid' : undefined}
    initial={{ opacity: 0, y: reduced ? 0 : centered ? 8 : -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -4 }}
    transition={{ duration: reduced ? 0 : .17 }}
    data-emphasis={event.emphasis} data-effect-kind={receipt ? 'transaction' : event.kind} aria-label={transferLabel}>
    {centered ? <div className="match-announcement-heading">
      {closeButton}
      {event.card || heist ? <RoyalArt prop={heist ? 'vault' : event.card?.deck === 'chance' ? 'chance' : 'chest'} /> :
        <span className="match-announcement-icon" aria-hidden="true">{event.kind === 'jail' ? <LockKeyhole size={28} /> : <Icon size={28} />}</span>}
      <span className="match-announcement-label">{event.card ? DECK_NAMES[event.card.deck] :
        raid ? heist ? 'Bank Heist' : 'Shutdown result' : announcementLabels[event.kind] ?? 'Match milestone'}</span>
      <h2><ActivityTitle title={event.card?.title ?? (raid ? heist ? 'Vault opened' : event.level === undefined ?
        'Landmark site raided' : 'Landmark downgraded' : event.title)} /></h2>
      {raid && <strong className="raid-payout">+{money(raid.amount)}</strong>}
      {raid && event.previousLevel !== undefined && <p>{event.counterparty?.name} · Level {event.previousLevel} → {event.level}</p>}
      {event.card && event.actor && <p className="match-announcement-actor"><ActorSeal actor={event.actor} kind={event.kind} />{event.actor.name} drew this card</p>}
    </div> : <div className="match-notice-heading">
      <ActorSeal actor={event.actor} kind={event.kind} />
      <strong><ActivityTitle title={event.title} /></strong>
      {auctionWon ? <RoyalArt prop="gavel" className="notice-gavel" /> : <Icon className="match-notice-icon" size={20} aria-hidden="true" />}
      {closeButton}
    </div>}
    {receipt && <div className="match-notice-detail">
      {reason && <p>{reason} <b>{money(receipt.amount)}</b></p>}
      <TransferLine transfer={receipt} />
    </div>}
    {!receipt && (event.card || event.details?.length || event.kind === 'upgrade' || (centered && !!event.transfers?.length)) && <div className="match-notice-detail">
      {event.card && <p>{event.card.instruction}</p>}
      {raid && <p className="raid-event-copy">{event.title}</p>}
      {(centered || event.card || event.kind === 'upgrade' ? event.details : event.details?.slice(0, 1))?.map((detail, index) => <p key={index}>{detail}</p>)}
      {event.kind === 'upgrade' && event.amount !== undefined && <p>Paid <b>{money(event.amount)}</b> for construction.</p>}
      {centered && event.transfers?.map((transfer, index) => <TransferLine key={index} transfer={transfer} />)}
      {!centered && event.card && !!event.transfers?.length && <p>{event.transfers.map(transfer =>
        `${transfer.from?.name ?? 'Bank'} → ${transfer.to?.name ?? 'Bank'} ${money(transfer.amount)}`).join(' · ')}</p>}
    </div>}
  </motion.article>;
}

const companionAnchor = {
  auction: '.auction-modal', debt: '.debt-resolution', opening: '.opening-match', result: '.winner-modal',
};

function NoticeQueue({ events, draw, paused, animating, animatedCardId, viewer, companionReady,
  welcome, opening, cue }: NoticeProps) {
  const frequency = useNoticeFrequency();
  const settings = useCompanionPreferences();
  const { visible, reducedMotion } = useMotionPreferences();
  const animated = settings.animation && !reducedMotion;
  const enabled = !!viewer && settings.enabled && companionReady;
  const seen = useRef(new Set(events.map(event => event.id)));
  const draws = useRef(new Map<number, 'interactive' | 'announcement'>());
  const topicTimes = useRef(new Map<Reaction['topic'], number>());
  const lastVariant = useRef(new Map<Reaction['topic'], number>());
  const [queue, setQueue] = useState<QueuedNotice[]>([]);
  const [dismissedCues, setDismissedCues] = useState<ReadonlySet<string>>(() => new Set());
  const [introDone, setIntroDone] = useState(false);
  const [step, setStep] = useState(0);
  const [focusedNotice, setFocusedNotice] = useState<string>();
  const dialog = useRoyalModalElement();

  useEffect(() => enabled ? preloadExpressions() : undefined, [enabled]);
  useEffect(() => {
    const now = performance.now();
    const added: QueuedNotice[] = [];
    const outcomes = new Map<string, NoticeContent>();
    const replacedDraws = new Set<string>();
    if (draw && !draws.current.has(draw.id)) {
      draws.current.set(draw.id, draw.player.isAI ? 'announcement' : 'interactive');
      if (draw.player.isAI) added.push({ id: `draw-${draw.id}`, centered: true, priority: 2, content: {
        kind: 'card', title: draw.card.title,
        actor: { id: String(draw.player.id), name: draw.player.name, color: draw.player.color },
        card: { id: draw.card.id, deck: draw.card.deck, title: draw.card.title, instruction: draw.card.description },
      } });
    }
    const fresh = events.filter(event => !seen.current.has(event.id));
    const localJail = viewer && fresh.some(event =>
      event.kind === 'jail' && event.actor?.id === viewer.id && event.emphasis === 'important');
    for (const event of fresh) {
      seen.current.add(event.id);
      if (seen.current.size > 384) seen.current.delete(seen.current.values().next().value!);
      const priority = activityNoticePriority(event, frequency);
      if (localJail && event.kind === 'roll' && event.actor?.id === viewer?.id) continue;
      let reaction = enabled && viewer ? reactionFor(event, viewer, events) : undefined;
      if (reaction && frequency === 'important' && reaction.priority < 3 && priority < 2 && reaction.topic !== 'doubles') {
        reaction = undefined;
      }
      // A direct Jail card is a single outcome. Its matching Jail activity is
      // still available in the history with the rest of the turn.
      if (reaction?.topic === 'jailEnter' && viewer && fresh.some(candidate =>
        candidate.kind === 'card' && candidate.turn === event.turn && candidate.actor?.id === viewer.id &&
        reactionFor(candidate, viewer, events)?.topic === 'cardJail')) continue;
      let voice: SpokenNotice | undefined;
      if (reaction && (reaction.priority > 1 || now - (topicTimes.current.get(reaction.topic) ?? -Infinity) >= 8_000)) {
        const variant = dialogueVariant(reaction.topic, event.id, lastVariant.current.get(reaction.topic));
        voice = { reaction, variant };
        topicTimes.current.set(reaction.topic, now);
        lastVariant.current.set(reaction.topic, variant);
      }
      if (!priority && !voice) continue;
      const id = event.card?.drawId;
      const presentation = id === undefined ? undefined : draws.current.get(id);
      if (presentation === 'announcement') {
        if (!voice) {
          outcomes.set(`draw-${id}`, event);
          continue;
        }
        replacedDraws.add(`draw-${id}`);
      }
      const centered = presentation !== 'interactive' && isCenterActivityNotice(event);
      const rent = event.kind === 'rent';
      if (visible || centered || rent) added.push({ id: event.id, content: event, centered, priority, voice, addedAt: now,
        waiting: animating && (!!voice || rent || (centered && event.id !== animatedCardId)) });
    }
    if (!added.length && !outcomes.size && !localJail) return;
    setQueue(current => {
      const next = [...current, ...added].filter(notice => !replacedDraws.has(notice.id) &&
        !(localJail && notice.content.kind === 'roll' && notice.content.actor?.id === viewer?.id)).map(notice => {
        const outcome = outcomes.get(notice.id);
        return outcome ? { ...notice, content: outcome } : notice;
      });
      const compact = next.filter(notice => !notice.centered && notice.content.kind !== 'rent');
      compact.sort((a, b) => (b.voice?.reaction.priority ?? b.priority) - (a.voice?.reaction.priority ?? a.priority));
      return [...next.filter(notice => notice.centered || notice.content.kind === 'rent').slice(-18), ...compact.slice(0, 6)];
    });
  }, [events, draw, frequency, visible, animating, animatedCardId, viewer, enabled]);

  useEffect(() => {
    setQueue(current => current.map(notice => notice.waiting && (!animating || (!notice.voice && animatedCardId === notice.id))
      ? { ...notice, waiting: false } : notice));
  }, [animating, animatedCardId]);

  useEffect(() => {
    setQueue(current => current.filter(notice => {
      if (!visible) return notice.centered || notice.content.kind === 'rent';
      if (frequency === 'standard' || notice.priority > 1 || notice.centered) return true;
      return notice.voice?.reaction.topic === 'doubles' || (notice.voice?.reaction.priority ?? 0) >= 3;
    }));
  }, [frequency, visible]);

  const contentHost = dialog?.querySelector('.royal-dialog-body');
  const candidates: LiveNotice[] = visible ? queue.flatMap(entry => {
    if (entry.waiting || (entry.addedAt !== undefined && performance.now() - entry.addedAt > 24_000)) return [];
    const voice = enabled ? entry.voice : undefined;
    if (!entry.priority && !voice) return [];
    const urgent = entry.content.kind === 'rent' || (entry.content.kind === 'jail' && entry.content.emphasis === 'important');
    const relatedDecision = voice && dialog?.matches('.raid-modal') &&
      (entry.content.kind === 'rent' || entry.content.kind === 'card') ? contentHost : null;
    if (voice ? !relatedDecision && (!!dialog || paused) : !urgent && (!!dialog || paused)) return [];
    return [{ id: entry.id, voice, notice: entry, priority: voice?.reaction.priority ?? (urgent ? 3 : entry.priority),
      host: voice ? relatedDecision : urgent ? dialog : null, tutorial: false }];
  }) : [];
  if (enabled && visible && cue && !dismissedCues.has(cue.id) && (!cue.tutorialTip || settings.tutorials) &&
    (frequency === 'standard' || cue.reaction.priority > 1)) {
    const host = cue.anchor && dialog?.matches(companionAnchor[cue.anchor]) ? contentHost : null;
    if (host || (!cue.anchor && !dialog && !paused && !animating)) {
      candidates.push({ id: cue.id, voice: { reaction: cue.reaction, variant: dialogueVariant(cue.reaction.topic, cue.id) },
        notice: undefined, priority: cue.reaction.priority, host, tutorial: false });
    }
  }
  const welcomeHost = opening && dialog?.matches(companionAnchor.opening) ? contentHost : null;
  if (viewer && enabled && welcome && !introDone && visible && (welcomeHost || (!dialog && !paused && !animating))) {
    const tutorial = settings.tutorials && !hasSeenTutorial(viewer.mode);
    const reaction = speak('welcome', { player: viewer.name === 'You' ? 'Your Majesty' : viewer.name });
    candidates.push({ id: 'welcome', voice: { reaction, variant: dialogueVariant('welcome', viewer.id) },
      notice: undefined, priority: tutorial ? 2.5 : 1, host: welcomeHost, tutorial });
  }
  candidates.sort((left, right) => right.priority - left.priority);
  const active: LiveNotice | undefined = candidates[0];
  const activeId = active?.id;
  const notice = active?.notice;
  const voice = active?.voice;
  const host = active?.host;
  const tour = active?.tutorial && viewer ? tutorialSteps(viewer) : undefined;
  const ttl = voice ? voice.reaction.priority === 4 || tour ? undefined : voice.reaction.priority > 1 ? 6200 : 3700
    : notice?.centered ? 7500 : 3600;

  function dismiss(id: string) {
    if (id === 'welcome') {
      if (tour && viewer) finishTutorial(viewer.mode);
      setIntroDone(true);
    } else if (id === cue?.id) setDismissedCues(previous => new Set([...previous, id]));
    else setQueue(current => current.filter(entry => entry.id !== id));
  }

  useEffect(() => {
    setFocusedNotice(undefined);
  }, [activeId]);

  useEffect(() => {
    if (!activeId || ttl === undefined || focusedNotice === activeId) return;
    const timer = window.setTimeout(() => dismiss(activeId), ttl);
    return () => window.clearTimeout(timer);
  }, [activeId, ttl, cue?.id, focusedNotice]);

  const liveNotice = <div className={host && voice ? 'seraphina-in-dialog' : undefined}>
    <AnimatePresence mode="wait">
      {voice && activeId ? <div key={`voice-${activeId}`} className={host ? undefined : 'seraphina-dock'}>
        <SeraphinaDialogue reaction={voice.reaction} variant={voice.variant} animated={animated}
          embedded={!!host} kind={notice?.content.kind} deck={notice?.content.card?.deck} onDismiss={() => dismiss(activeId)}
          onFocusChange={focused => setFocusedNotice(focused ? activeId : undefined)}
          tutorial={tour && { step: tour[step], index: step, count: tour.length,
            onNext: () => step + 1 < tour.length ? setStep(step + 1) : dismiss(activeId) }} />
      </div> : notice && <motion.div key={notice.id} role="status" aria-atomic="true"
        className={`match-notices match-notices--${notice.centered ? 'center' : 'board'}${host ? ' match-notices--dialog' : ''}`}>
        <ActivityNotice notice={notice} reduced={reducedMotion} close={() => dismiss(notice.id)} />
      </motion.div>}
    </AnimatePresence>
  </div>;
  return host ? createPortal(liveNotice, host) : liveNotice;
}

export const MatchActivityNotices = memo(function MatchActivityNotices(props: NoticeProps) {
  return <NoticeQueue key={props.matchId} {...props} />;
});

export default ActivityLog;

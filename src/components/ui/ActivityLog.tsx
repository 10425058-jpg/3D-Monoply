import { BOARD_SPACES, DECK_NAMES } from '../../data/boardData';
import { getBoardCard } from '../../data/cardsData';
import React, { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { dialogueVariant } from '../../companion/dialogue';
import { finishTutorial, hasSeenTutorial, setNoticeFrequency, useCompanionPreferences, useNoticeFrequency } from '../../companion/preferences';
import { previewCardReaction, reactionFor, speak, type CompanionCue, type CompanionViewer, type Reaction } from '../../companion/reactions';
import { preloadExpressions, RoyalNotification, SeraphinaDialogue, tutorialSteps } from '../../companion/SeraphinaDialogue';
import {
  ArrowDownUp, ArrowRight, Banknote, Building2, ChevronDown, Coins, Crown, Dice5, DoorClosed,
  Flag, Gavel, Hammer, Handshake, Landmark, List, MapPin, ScrollText, TrainFront, Trophy, Wifi, X,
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
  opponentDraw?: { id: number; card: DeckCard; player: Pick<Player, 'id' | 'name' | 'color'> };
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
  voice?: SpokenNotice; pendingCard?: boolean;
};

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
  purchase: 'Property purchase', upgrade: 'Building upgrade', landmark: 'Landmark upgrade',
  rent: 'Rent paid', money: 'Treasury', go: 'Royal Gateway', tax: 'Tax', bail: 'Bail', sale: 'Property sale',
  auction: 'Auction', trade: 'Trade', mortgage: 'Mortgage', jail: BOARD_SPACES[10].name,
  bankruptcy: 'Bankruptcy', railroad: 'Railroad bonus', victory: 'Match complete',
};
const noticeExitMs = 160;

function ActivityNotice({ notice, close, closing, embedded, voice, animated, onFocus, onHover }: {
  notice: QueuedNotice; close: () => void; closing: boolean; embedded: boolean; voice?: SpokenNotice; animated: boolean;
  onFocus: (focused: boolean) => void; onHover: (hovered: boolean) => void;
}) {
  const { content: event, centered } = notice;
  const Icon = icons[event.kind];
  const receipt = event.transfers?.length === 1 && (event.kind === 'purchase' || event.kind === 'rent') ? event.transfers[0] : undefined;
  const raid = event.kind === 'railroad' ? event.transfers?.[0] : undefined;
  const heist = raid?.reason === 'Bank heist';
  const auctionWon = event.kind === 'auction' && !!event.transfers?.length;
  const damage = !!raid && !heist && event.level !== undefined && event.previousLevel !== undefined && event.level < event.previousLevel;
  const transferLabel = receipt && `${receipt.from?.name ?? 'Bank'} paid ${money(receipt.amount)} to ${receipt.to?.name ?? 'Bank'}${receipt.reason ? ` · ${receipt.reason}` : ''}`;
  const category = event.card ? DECK_NAMES[event.card.deck] : raid ? heist ? 'Bank Heist' : 'Shutdown result' :
    announcementLabels[event.kind] ?? 'Match activity';
  const title = event.card?.title ?? (raid ? heist ? 'Vault opened' : event.level === undefined ?
    'Landmark site raided' : 'Landmark downgraded' : event.title);
  const art = event.card || heist || auctionWon ? <RoyalArt prop={event.card?.deck ?? (heist ? 'vault' : 'gavel')} /> :
    <Icon className="match-notice-icon" size={17} aria-hidden="true" />;
  const closeButton = <button type="button" className="royal-notification-close match-notice-close" aria-label="Dismiss live notice"
    disabled={closing} onClick={close}>
    <X size={18} aria-hidden="true" />
  </button>;
  return <motion.article className={`match-notice${centered ? ' match-notice--center' : ''}${receipt ? ` effect-transaction receipt-${event.kind}` : ''}`}
    data-activity-notice={event.kind} data-deck={event.card?.deck} data-card-id={event.card?.id}
    data-card-status={event.card ? notice.pendingCard ? 'drawn' : 'resolved' : undefined} data-auction-win={auctionWon || undefined}
    data-raid-effect={heist ? 'vault' : damage ? 'damage' : raid ? 'raid' : undefined}
    initial={animated ? { opacity: 0, y: -6 } : false}
    animate={{ opacity: closing ? 0 : 1, y: closing ? -5 : 0 }}
    transition={{ duration: animated ? noticeExitMs / 1000 : 0, ease: 'easeOut' }}
    data-closing={closing || undefined} data-animated={animated && !closing || undefined}
    data-emphasis={event.emphasis} data-effect-kind={receipt ? 'transaction' : event.kind}
    aria-label={transferLabel}
    onPointerEnter={event => { if (event.pointerType === 'mouse') onHover(true); }}
    onPointerLeave={() => onHover(false)}
    onFocusCapture={() => onFocus(true)} onBlurCapture={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) onFocus(false);
    }}>
    <RoyalNotification mode={centered ? 'standard' : 'compact'} embedded={embedded}
      voice={voice && { ...voice, animated: animated && !closing }} controls={closeButton}
      heading={<header className="match-announcement-heading">
        <div className="royal-notification-ribbon">{art}<span className="match-announcement-label">{category}</span></div>
        <h2 className="royal-notification-title"><ActivityTitle title={title} /></h2>
        {event.card && event.actor && <p className="match-announcement-actor">
          <ActorSeal actor={event.actor} kind={event.kind} />{event.actor.name} drew this card
        </p>}
        {raid && <strong className="raid-payout">+{money(raid.amount)}</strong>}
        {raid && event.previousLevel !== undefined && <p>{event.counterparty?.name} · Level {event.previousLevel} → {event.level}</p>}
      </header>}>
      {(event.card || !!event.details?.length || event.kind === 'upgrade' || !!event.transfers?.length) && <div className="match-notice-detail">
        {event.card && <p className="match-card-instructions"><Crown size={16} aria-hidden="true" />{event.card.instruction}</p>}
        {receipt?.reason && <p>{receipt.reason} <b>{money(receipt.amount)}</b></p>}
        {raid && <p className="raid-event-copy">{event.title}</p>}
        {event.details?.map((detail, index) => <p key={index}>{detail}</p>)}
        {event.kind === 'upgrade' && event.amount !== undefined && <p>Paid <b>{money(event.amount)}</b> for construction.</p>}
        {event.transfers?.map((transfer, index) => <TransferLine key={index} transfer={transfer} />)}
      </div>}
    </RoyalNotification>
  </motion.article>;
}

const companionAnchor = {
  auction: '.auction-modal', debt: '.debt-resolution', opening: '.opening-match', result: '.winner-modal',
};

const urgentNotice = ({ content }: QueuedNotice) => content.kind === 'rent' ||
  (content.kind === 'jail' && content.emphasis === 'important');

function noticeDuration({ content, centered, pendingCard }: QueuedNotice, withCompanion: boolean) {
  if (pendingCard) return undefined;
  if (content.card) {
    const words = [content.card.title, content.card.instruction, ...(content.details ?? [])].join(' ').trim().split(/\s+/).length;
    const readingTime = 4000 + words * 300 + (content.transfers?.length ?? 0) * 2000 + (withCompanion ? 4500 : 0);
    return Math.min(32_000, Math.max(10_000, readingTime));
  }
  if (centered) return withCompanion ? 11_000 : 7500;
  const hasReceipt = !!content.transfers?.length || !!content.details?.length;
  return withCompanion ? hasReceipt ? 8500 : 6500 : hasReceipt ? 5500 : 3600;
}

function NoticeQueue({ events, opponentDraw, paused, animating, animatedCardId, viewer, companionReady,
  welcome, opening, cue }: NoticeProps) {
  const frequency = useNoticeFrequency();
  const settings = useCompanionPreferences();
  const { visible, reducedMotion } = useMotionPreferences();
  const animated = settings.animation && !reducedMotion;
  const enabled = !!viewer && settings.enabled && companionReady;
  const seen = useRef(new Set(events.map(event => event.id)));
  const draws = useRef(new Set<number>());
  const lastVariant = useRef(new Map<Reaction['topic'], number>());
  const [queue, setQueue] = useState<QueuedNotice[]>([]);
  const [dismissedCues, setDismissedCues] = useState<ReadonlySet<string>>(() => new Set());
  const [introDone, setIntroDone] = useState(false);
  const [step, setStep] = useState(0);
  const [focusedNotice, setFocusedNotice] = useState<string>();
  const [hoveredNotice, setHoveredNotice] = useState<string>();
  const [closingNotice, setClosingNotice] = useState<string>();
  const dialog = useRoyalModalElement();

  useEffect(() => enabled ? preloadExpressions() : undefined, [enabled]);
  useEffect(() => {
    const added: QueuedNotice[] = [];
    const outcomes = new Map<string, Pick<QueuedNotice, 'content' | 'voice' | 'pendingCard'>>();
    function speakFor(reaction: Reaction | undefined, id: string): SpokenNotice | undefined {
      if (!reaction) return;
      const variant = dialogueVariant(reaction.topic, id, lastVariant.current.get(reaction.topic));
      lastVariant.current.set(reaction.topic, variant);
      return { reaction, variant };
    }
    if (opponentDraw && !draws.current.has(opponentDraw.id)) {
      const { id: drawId, card, player } = opponentDraw;
      draws.current.add(drawId);
      const id = `draw-${drawId}`;
      added.push({ id, centered: true, priority: 2, pendingCard: true, voice: speakFor(previewCardReaction(card), id), content: {
        kind: 'card', title: card.title, actor: { id: String(player.id), name: player.name, color: player.color },
        card: { id: card.id, deck: card.deck, title: card.title, instruction: card.description },
      } });
    }
    for (const [index, event] of events.entries()) {
      if (seen.current.has(event.id)) continue;
      seen.current.add(event.id);
      if (seen.current.size > 384) seen.current.delete(seen.current.values().next().value!);
      // A direct Jail card already records the same player being sent to Jail.
      const next = event.kind === 'jail' && events[index + 1];
      if (next && !next.silent && next.sequence === event.sequence + 1 && next.turn === event.turn &&
        next.actor?.id === event.actor?.id && next.card && getBoardCard(next.card.id)?.actionType === 'go_to_jail') continue;
      const drawId = event.card?.drawId;
      const hasPreview = drawId !== undefined && draws.current.has(drawId);
      const priority = activityNoticePriority(event, frequency) ||
        (!event.silent && frequency === 'standard' && event.kind === 'money' && event.transfers?.length ? 1 : 0);
      if (!priority && !hasPreview) continue;
      // A reconnect can settle a card already on screen without replaying other history.
      const reactionEvent = hasPreview && event.silent ? { ...event, silent: false } : event;
      const voice = speakFor(viewer && reactionFor(reactionEvent, viewer, events), event.id);
      if (hasPreview) {
        outcomes.set(`draw-${drawId}`, { content: event, voice, pendingCard: false });
        continue;
      }
      const centered = isCenterActivityNotice(event);
      if (visible || centered || priority > 1) added.push({ id: event.id, content: event, centered, priority, voice,
        waiting: animating && (event.kind === 'rent' || (centered && event.id !== animatedCardId)) });
    }
    if (!added.length && !outcomes.size) return;
    setQueue(current => {
      const next = [...current, ...added].map(notice => {
        const outcome = outcomes.get(notice.id);
        return outcome ? { ...notice, ...outcome } : notice;
      });
      const essential = (notice: QueuedNotice) => notice.centered || notice.priority > 1;
      return [...next.filter(essential), ...next.filter(notice => !essential(notice)).slice(0, 6)];
    });
  }, [events, opponentDraw, frequency, visible, animating, animatedCardId, viewer]);

  useEffect(() => {
    setQueue(current => current.map(notice => notice.waiting && (!animating || animatedCardId === notice.id)
      ? { ...notice, waiting: false } : notice));
  }, [animating, animatedCardId]);

  useEffect(() => {
    setQueue(current => current.filter(notice => notice.centered || notice.priority > 1 || (visible && frequency === 'standard')));
  }, [frequency, visible]);

  const contentHost = dialog?.querySelector('.royal-dialog-body');
  const canEmbed = !!contentHost && !dialog?.matches('.card-reveal, .opening-match, [data-closing]');
  const canShow = (entry: QueuedNotice) => {
    if (entry.waiting) return false;
    if (urgentNotice(entry)) return !dialog || canEmbed;
    if (dialog) return canEmbed && (
      (!!entry.content.card && !entry.pendingCard && dialog.matches('.debt-resolution, .raid-modal, .winner-modal')) ||
      (entry.content.kind === 'bankruptcy' && dialog.matches('.winner-modal'))
    );
    return !paused;
  };
  // Finish the current dismissal before presenting another receipt or card.
  const notice = !visible ? undefined : closingNotice ? queue.find(entry => entry.id === closingNotice && canShow(entry)) :
    queue.find(entry => urgentNotice(entry) && canShow(entry)) ?? queue.find(canShow);
  const noticeVoice = enabled ? notice?.voice : undefined;
  const freeBoard = !dialog && !paused && !animating;
  const cueHost = cue?.anchor && dialog?.matches(companionAnchor[cue.anchor]) ? contentHost : null;
  const currentCue = !notice && !closingNotice && enabled && visible && cue && !dismissedCues.has(cue.id) &&
    (!cue.tutorialTip || settings.tutorials) && (frequency === 'standard' || cue.reaction.priority > 1) &&
    (cueHost || (!cue.anchor && freeBoard)) ? cue : undefined;
  const welcomeHost = opening && dialog?.matches(companionAnchor.opening) ? contentHost : null;
  const introduction = !notice && !closingNotice && !currentCue && viewer && enabled && welcome && !introDone && visible && (welcomeHost || freeBoard);
  const tour = introduction && settings.tutorials && !hasSeenTutorial(viewer.mode) ? tutorialSteps(viewer) : undefined;
  const cueReaction = currentCue?.reaction ?? (introduction ? speak('welcome', { player: viewer.name === 'You' ? 'Your Majesty' : viewer.name }) : undefined);
  const activeId = notice?.id ?? currentCue?.id ?? (introduction ? 'welcome' : undefined);
  const host = notice ? contentHost : currentCue ? cueHost : introduction ? welcomeHost : null;
  const ttl = notice ? noticeDuration(notice, !!noticeVoice) :
    cueReaction && !host && !tour ? cueReaction.priority > 1 ? 6200 : 3700 : undefined;

  function dismiss(id: string) {
    if (id === 'welcome') {
      if (tour && viewer) finishTutorial(viewer.mode);
      setIntroDone(true);
    } else if (id === cue?.id) setDismissedCues(previous => new Set([...previous, id]));
    else if (animated) setClosingNotice(id);
    else setQueue(current => current.filter(entry => entry.id !== id));
  }

  useEffect(() => {
    if (!closingNotice) return;
    const timer = window.setTimeout(() => {
      setQueue(current => current.filter(entry => entry.id !== closingNotice));
      setClosingNotice(undefined);
    }, animated ? noticeExitMs : 0);
    return () => window.clearTimeout(timer);
  }, [animated, closingNotice]);

  useEffect(() => {
    setFocusedNotice(undefined);
    setHoveredNotice(undefined);
  }, [activeId, host]);

  useEffect(() => {
    if (!activeId || ttl === undefined || closingNotice === activeId || focusedNotice === activeId || hoveredNotice === activeId) return;
    const timer = window.setTimeout(() => dismiss(activeId), ttl);
    return () => window.clearTimeout(timer);
  }, [activeId, ttl, cue?.id, focusedNotice, hoveredNotice, closingNotice, host, notice?.content, animated]);

  // Gameplay notices enter immediately even if a tutorial is still animating.
  const liveNotice = <div className={host ? 'seraphina-in-dialog' : undefined} aria-live={cueReaction ? undefined : 'polite'}>
    {notice ? (
      <div key={notice.id} aria-atomic="true"
        className={`match-notices match-notices--${notice.centered ? 'center' : 'board'}${host ? ' match-notices--embedded' : ''}${noticeVoice ? ' match-notices--with-companion' : ''}`}>
        <ActivityNotice notice={notice} closing={closingNotice === notice.id} embedded={!!host}
          close={() => dismiss(notice.id)} voice={noticeVoice} animated={animated} onFocus={focused => setFocusedNotice(focused ? notice.id : undefined)}
          onHover={hovered => setHoveredNotice(hovered ? notice.id : undefined)} />
      </div>
    ) : (
      <AnimatePresence>
        {cueReaction && activeId && (
          <div key={activeId} className={host ? undefined : 'seraphina-dock'}>
            <SeraphinaDialogue reaction={cueReaction} variant={dialogueVariant(cueReaction.topic, activeId)} animated={animated}
              embedded={!!host} onDismiss={() => dismiss(activeId)}
              onFocusChange={focused => setFocusedNotice(focused ? activeId : undefined)}
              tutorial={tour && { step: tour[step], index: step, count: tour.length,
                onNext: () => step + 1 < tour.length ? setStep(step + 1) : dismiss(activeId) }} />
          </div>
        )}
      </AnimatePresence>
    )}
  </div>;
  return host ? createPortal(liveNotice, host) : liveNotice;
}

export const MatchActivityNotices = memo(function MatchActivityNotices(props: NoticeProps) {
  return <NoticeQueue key={props.matchId} {...props} />;
});

export default ActivityLog;

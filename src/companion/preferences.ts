import { useSyncExternalStore } from 'react';
import type { NoticeFrequency } from '../game/matchActivity';
import type { CompanionMode } from './reactions';

const settingsKey = 'monopoly-seraphina';
// Reuse the frequency preference already exposed by Match Activity.
const frequencyKey = 'monopoly-activity-notices';
const tutorialKey = 'monopoly-seraphina-tutorial';
const defaults = { enabled: true, animation: true, tutorials: true };
type Settings = typeof defaults;
let preferences: Settings | undefined;
let frequency: NoticeFrequency | undefined;
const listeners = new Set<() => void>();
const completed = new Set<CompanionMode>();

function readSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) ?? 'null');
    if (saved) return {
      enabled: typeof saved.enabled === 'boolean' ? saved.enabled : defaults.enabled,
      animation: typeof saved.animation === 'boolean' ? saved.animation : defaults.animation,
      tutorials: typeof saved.tutorials === 'boolean' ? saved.tutorials : defaults.tutorials,
    };
  } catch { /* A browser may restrict access to storage. */ }
  return defaults;
}

function readFrequency(): NoticeFrequency {
  try { return localStorage.getItem(frequencyKey) === 'important' ? 'important' : 'standard'; }
  catch { return 'standard'; }
}

const notify = () => listeners.forEach(listener => listener());
const sync = ({ key }: StorageEvent) => {
  if (key === null || key === settingsKey) preferences = readSettings();
  if (key === null || key === frequencyKey) frequency = readFrequency();
  notify();
};
function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener('storage', sync);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', sync);
  };
}

export function useCompanionPreferences() {
  return useSyncExternalStore(subscribe, () => preferences ??= readSettings(), () => defaults);
}

export function useNoticeFrequency() {
  return useSyncExternalStore(subscribe, () => frequency ??= readFrequency(), () => 'standard' as NoticeFrequency);
}

export function setCompanionPreference(key: keyof Settings, value: boolean) {
  preferences = { ...(preferences ?? readSettings()), [key]: value };
  try { localStorage.setItem(settingsKey, JSON.stringify(preferences)); }
  catch { /* Keep the preference in this tab. */ }
  notify();
}

export function setNoticeFrequency(value: NoticeFrequency) {
  frequency = value;
  try { localStorage.setItem(frequencyKey, value); }
  catch { /* Keep the preference in this tab. */ }
  notify();
}

export function hasSeenTutorial(mode: CompanionMode) {
  if (completed.has(mode)) return true;
  try { return localStorage.getItem(`${tutorialKey}-${mode}`) === 'seen'; }
  catch { return false; }
}

export function finishTutorial(mode: CompanionMode) {
  completed.add(mode);
  try { localStorage.setItem(`${tutorialKey}-${mode}`, 'seen'); }
  catch { /* Remember this tour in the current tab. */ }
}

export const matchModes = {
  quick: { label: 'Quick Match', durationMs: 5 * 60_000 },
  standard: { label: 'Standard Match', durationMs: 10 * 60_000 },
  unlimited: { label: 'Unlimited Match', durationMs: null },
} as const;

export type MatchMode = keyof typeof matchModes;
export const matchModeIds = ['quick', 'standard', 'unlimited'] as const;
export const onlineRulesets = ['classic-v2', 'arcade-v2'] as const;
export type OnlineRuleset = 'mini-v1' | typeof onlineRulesets[number];
export const PARITY_CONTENT_VERSION = 'central-castle@2';

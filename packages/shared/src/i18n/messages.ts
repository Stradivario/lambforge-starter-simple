import { Dictionary, translator } from './translate';

/**
 * Everything the API says to a person (the GraphQL error messages). Keyed,
 * in both languages - the API picks the caller's language (`x-lang`). A new
 * sentence = a key in BOTH maps (the type refuses a missing one).
 */
const en = {
  // --- access ---
  'error.sign-in': 'Sign in required',
  'error.not-allowed': 'Not allowed',
  'error.admin-only': 'Only a platform admin can do this.',
  'error.people-only':
    'People only: do this in the app. An AI assistant can not.',
  'error.not-found': '{thing} was not found - it may have been removed.',
  // --- things (for `error.not-found`) ---
  'thing.todo': 'The todo',
  'thing.user': 'The person',
} as const;

export type MessageKey = keyof typeof en;

const bg: Record<MessageKey, string> = {
  'error.sign-in': 'Необходим е вход в системата',
  'error.not-allowed': 'Не е позволено',
  'error.admin-only': 'Само администратор на платформата може да направи това.',
  'error.people-only':
    'Само за хора: направете го в приложението. AI асистент не може.',
  'error.not-found': '{thing} не е намерен(а) - може да е премахнат(а).',
  'thing.todo': 'Задачата',
  'thing.user': 'Човекът',
};

export const MESSAGES: Dictionary<MessageKey> = { en, bg };

/** `message('bg', 'error.not-found', { thing })`. */
export const message = translator(MESSAGES);

/** A refusal a rule returns: the API turns it into the error message. */
export interface Problem {
  key: MessageKey;
  params?: Record<string, string | number>;
}

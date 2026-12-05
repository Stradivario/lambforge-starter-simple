import { message, MESSAGES } from './messages';
import { formatDate, formatMoney, interpolate, toLang } from './translate';

describe('i18n', () => {
  it('has every message in both languages', () => {
    expect(Object.keys(MESSAGES.bg).sort()).toEqual(
      Object.keys(MESSAGES.en).sort(),
    );
    for (const text of Object.values(MESSAGES.bg)) expect(text).toBeTruthy();
  });

  it('interpolates and falls back', () => {
    expect(interpolate('{a} and {b}', { a: 'x' })).toBe('x and ');
    expect(message('en', 'error.not-found', { thing: 'The todo' })).toBe(
      'The todo was not found - it may have been removed.',
    );
    expect(toLang('bg-BG,bg;q=0.9')).toBe('bg');
    expect(toLang('EN')).toBe('en');
    // an unsupported language falls back to the default (English)
    expect(toLang('de')).toBe('en');
    expect(toLang(undefined)).toBe('en');
  });

  it('formats money and dates', () => {
    expect(formatMoney('en', 1234.5)).toBe('1,234.50 EUR');
    expect(formatMoney('bg', null)).toBe('');
    expect(formatDate('2026-12-14')).toBe('14.12.2026');
  });
});

import { describe, expect, it } from 'vitest';
import { translations } from './translations';

describe('empty-workout texts', () => {
  const keys = (lang: 'pl' | 'en') => Object.keys(translations[lang]).filter((k) => k.startsWith('emptyWorkout.')).sort();
  it('exist in both languages, with the same keys and no empty text', () => {
    expect(keys('pl').length).toBeGreaterThanOrEqual(10);
    expect(keys('en')).toEqual(keys('pl'));
    for (const lang of ['pl', 'en'] as const) {
      for (const k of keys(lang)) expect((translations[lang] as Record<string, string>)[k].trim().length).toBeGreaterThan(0);
    }
  });
});

describe('GYM-16 texts', () => {
  const keys = (lang: 'pl' | 'en') => Object.keys(translations[lang]).filter((k) => /^(state\.|settings\.(section\.|err\.|notSavedReverted|revertedDesc|currentPasswordWrong)|calories\.err\.|auth\.err\.|auth\.(invalidCredentials|networkError|serverError|tooManyAttempts|showPassword|hidePassword|passwordMin|usernameMin))/.test(k)).sort();
  it('exist in both languages with the same keys and no empty text', () => {
    expect(keys('pl').length).toBeGreaterThanOrEqual(30);
    expect(keys('en')).toEqual(keys('pl'));
    for (const lang of ['pl', 'en'] as const) {
      for (const k of keys(lang)) expect((translations[lang] as Record<string, string>)[k].trim().length).toBeGreaterThan(0);
    }
  });
});

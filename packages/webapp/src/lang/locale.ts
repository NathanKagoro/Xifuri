import swahiliPhrases from './sw/phrases.json';

export const LOCALES = [
  { name: 'English', value: 'en' },
  { name: 'Kiswahili', value: 'sw' },
  { name: 'العربية', value: 'ar' },
];

const STORAGE_KEY = 'lang';
const phrases: Record<string, Record<string, string>> = { sw: swahiliPhrases };

const isSupported = (locale?: string | null): locale is string =>
  LOCALES.some(({ value }) => value === locale);

const readStorage = (): string | null => {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

/**
 * Retrieves the language of the app: the one in the address, then the one the
 * user chose on this device, then the one of the organization.
 */
export const getCurrentLocale = (): string => {
  const fromAddress = new URLSearchParams(window.location.search).get('lang');
  if (isSupported(fromAddress)) return fromAddress;

  const chosen = readStorage();
  if (isSupported(chosen)) return chosen;

  const ofOrganization = document.cookie.match(/(?:^|; )locale=([^;]*)/)?.[1];
  return isSupported(ofOrganization) ? ofOrganization : 'en';
};

/** Saves the chosen language on this device and reloads the app in it. */
export const changeLocale = (locale: string): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Private browsing can refuse to store it, so the address carries it.
  }
  const url = new URL(window.location.href);

  if (readStorage() === locale) url.searchParams.delete('lang');
  else url.searchParams.set('lang', locale);

  if (url.href === window.location.href) window.location.reload();
  else window.location.assign(url.href);
};

const currentPhrases = phrases[getCurrentLocale()];

/**
 * Translates a phrase that is written in the code in English. The phrases of
 * `index.json` use `intl.get` instead.
 */
export const tx = (phrase: string): string =>
  currentPhrases?.[phrase] ?? phrase;

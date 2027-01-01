import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';

type Phrases = { [key: string]: string | Phrases };

const SERVER = __dirname;
const WEBAPP = join(__dirname, '../../../webapp/src/lang');

const read = (...path: string[]): Phrases =>
  JSON.parse(readFileSync(join(...path), 'utf8'));

const flatten = (phrases: Phrases, prefix = ''): Record<string, string> =>
  Object.entries(phrases).reduce<Record<string, string>>(
    (all, [key, value]) => ({
      ...all,
      ...(typeof value === 'object'
        ? flatten(value, `${prefix}${key}/`)
        : { [prefix + key]: String(value) }),
    }),
    {},
  );

/** The names of the values that fill a phrase, and its HTML tags. */
const getPlaceholders = (phrase: string) =>
  [
    ...new Set(phrase.match(/(?<!\b(?:one|other|shown) )\{\s*\w+(?=\s*[},])|<\/?\w+\s*\/?>|%\w/g) ?? []),
  ].sort();

const expectComplete = (english: Phrases, swahili: Phrases) => {
  const from = flatten(english);
  const to = flatten(swahili);

  expect(
    Object.keys(from).filter((key) => !to[key]?.trim() && from[key].trim()),
  ).toEqual([]);
  expect(
    Object.keys(from).filter(
      (key) =>
        getPlaceholders(from[key]).join() !== getPlaceholders(to[key]).join(),
    ),
  ).toEqual([]);
};

describe('Swahili phrases', () => {
  it.each(readdirSync(join(SERVER, 'en')))('has every phrase of %s', (file) => {
    expect(existsSync(join(SERVER, 'sw', file))).toBe(true);
    expectComplete(read(SERVER, 'en', file), read(SERVER, 'sw', file));
  });

  it('has every phrase of the screens', () => {
    expectComplete(
      read(WEBAPP, 'en/index.json'),
      read(WEBAPP, 'sw/index.json'),
    );
  });
});

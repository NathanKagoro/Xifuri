import type { PayrollRates } from './Payroll.types';

interface DatedRates {
  effectiveFrom: string;
  rates: PayrollRates;
}

/**
 * The rates of mainland Tanzania. They last changed in July 2023, when the SDL
 * went from 4% to 3.5%, and were still the same in the Finance Act 2026. An
 * office can add newer ones itself, without an update of the app.
 */
export const BUILT_IN_RATES: DatedRates[] = [
  {
    effectiveFrom: '2023-07-01',
    rates: {
      paye: [
        { above: 270000, rate: 8 },
        { above: 520000, rate: 20 },
        { above: 760000, rate: 25 },
        { above: 1000000, rate: 30 },
      ],
      secondJob: 30,
      nonResident: 15,
      nssfEmployee: 10,
      nssfEmployer: 10,
      sdl: 3.5,
      sdlMinimumEmployees: 10,
      wcf: 0.5,
      studentLoan: 15,
    },
  },
];

/** The newest rates that apply to a month, or none for a month before them. */
export const findRates = (
  month: string,
  rates: DatedRates[],
): DatedRates | undefined =>
  [...rates]
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
    .filter(({ effectiveFrom }) => effectiveFrom <= month)
    .pop();

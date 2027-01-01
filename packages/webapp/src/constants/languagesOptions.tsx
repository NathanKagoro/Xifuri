import { LOCALES } from '@/lang/locale';

export const getLanguages = (): Array<{ name: string; value: string }> =>
  LOCALES.filter(({ value }) => value !== 'ar');

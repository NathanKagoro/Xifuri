import * as moment from 'moment';
import 'moment/locale/ar-ly';
import 'moment/locale/sw';
import { I18nContext } from 'nestjs-i18n';

// Importing a locale also selects it, so English is selected again.
moment.locale('en');

const LOCALES: Record<string, string> = { ar: 'ar-ly', sw: 'sw' };

/** Retrieves the locale that formats the dates of the current request. */
export const getMomentLocale = (): string =>
  LOCALES[I18nContext.current()?.lang ?? ''] ?? 'en';

import { Button, Classes } from '@blueprintjs/core';
import { changeLocale, getCurrentLocale } from '@/lang/locale';

/** Flips the app between English and Swahili. */
export function LanguageSwitch() {
  const isSwahili = getCurrentLocale() === 'sw';

  // Names the other language in that language, so its speakers can find it.
  return (
    <Button
      className={Classes.MINIMAL}
      text={isSwahili ? 'English' : 'Kiswahili'}
      lang={isSwahili ? 'en' : 'sw'}
      onClick={() => changeLocale(isSwahili ? 'en' : 'sw')}
      data-testid={'language-switch'}
    />
  );
}

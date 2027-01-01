import intl from 'react-intl-universal';
import { SOURCE_LINK } from './source';

export const getFooterLinks = (): Array<{ title: string; link: string }> => [
  { title: intl.get('about.source'), link: SOURCE_LINK },
];

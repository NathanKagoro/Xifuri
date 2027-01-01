import intl from 'react-intl-universal';
import { SOURCE_LINK } from '@/constants/source';

/** Offers the source code, as the licence asks. */
export function AuthCopyright() {
  return (
    <a href={SOURCE_LINK} target="_blank" rel="noreferrer">
      {intl.get('about.source')}
    </a>
  );
}

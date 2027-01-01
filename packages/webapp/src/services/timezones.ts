import { TIMEZONE_ITEMS } from '@blueprintjs/datetime/lib/esm/common/timezoneItems';
import { lookupTimezoneOffset } from '@blueprintjs/datetime/lib/esm/common/timezoneOffsetUtils';

const DAR_ES_SALAAM = 'Africa/Dar_es_Salaam';

// The list of Blueprint only has Nairobi for East Africa.
if (!TIMEZONE_ITEMS.some(({ ianaCode }) => ianaCode === DAR_ES_SALAAM)) {
  TIMEZONE_ITEMS.push(
    lookupTimezoneOffset({ label: 'Dar es Salaam', ianaCode: DAR_ES_SALAAM }),
  );
}

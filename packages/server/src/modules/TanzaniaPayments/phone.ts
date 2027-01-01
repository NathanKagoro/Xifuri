import { MobileNetwork } from './TanzaniaPayments.types';

const NETWORK_PREFIXES: Array<[MobileNetwork, string[]]> = [
  [MobileNetwork.MPesa, ['74', '75', '76', '79']],
  [MobileNetwork.Mixx, ['65', '67', '71', '77']],
  [MobileNetwork.AirtelMoney, ['68', '69', '78']],
  [MobileNetwork.HaloPesa, ['61', '62', '63']],
];

/**
 * Converts a Tanzanian mobile number to the international format without the
 * plus sign. Returns null when the number is not a Tanzanian mobile number.
 */
export const normalizeTanzanianPhone = (value: string): string | null => {
  const digits = String(value ?? '').replace(/[\s()+.-]/g, '');
  const match = digits.match(/^(?:00255|255|0)?([67]\d{8})$/);

  return match ? `255${match[1]}` : null;
};

/**
 * Suggests the network of a normalized number from its prefix. Customers can
 * keep their number when they change network, so this is only a suggestion.
 */
export const suggestMobileNetwork = (phone: string): MobileNetwork | null => {
  const prefix = phone.slice(3, 5);
  const found = NETWORK_PREFIXES.find(([, list]) => list.includes(prefix));

  return found ? found[0] : null;
};

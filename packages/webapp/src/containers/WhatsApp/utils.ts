/**
 * Transforms a phone number to the digits that WhatsApp expects. Local numbers
 * (07.. or 06..) are Tanzanian. Empty when the number can't be used.
 */
export const getWhatsAppPhone = (phone?: string | null): string => {
  const trimmed = (phone ?? '').trim();
  const digits = trimmed.replace(/\D/g, '');

  if (trimmed.startsWith('+')) return digits.length >= 8 ? digits : '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (/^0[67]\d{8}$/.test(digits)) return `255${digits.slice(1)}`;
  if (/^[67]\d{8}$/.test(digits)) return `255${digits}`;

  return digits.length >= 11 ? digits : '';
};

/**
 * The page that opens WhatsApp with the message filled in. Nothing is sent
 * until the user presses send there, and it uses no paid service. Without a
 * number, WhatsApp asks who to send it to.
 */
export const getWhatsAppUrl = (
  phone: string | null | undefined,
  message: string,
): string =>
  `https://wa.me/${getWhatsAppPhone(phone)}?text=${encodeURIComponent(message)}`;

/** Whether customers can open links to this installation. */
export const isPublicHost = (hostname: string): boolean =>
  !/^(localhost|.*\.local|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/.test(
    hostname,
  );

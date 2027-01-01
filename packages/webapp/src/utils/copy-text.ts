/**
 * Copies a text. Browsers only offer the clipboard on https and localhost, so
 * the other computers of an office use the older way.
 */
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard) {
    return navigator.clipboard.writeText(text);
  }
  const focused = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  field.value = text;
  field.style.position = 'fixed';
  field.style.opacity = '0';

  // A dialog takes the focus back from anything outside it.
  const parent = focused?.closest('[role="dialog"]');
  (parent ?? document.body).appendChild(field);
  field.select();
  const isCopied = document.execCommand('copy');
  field.remove();
  focused?.focus();

  if (!isCopied) throw new Error('The browser refused to copy.');
}

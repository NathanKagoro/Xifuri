import { formatTaxNumber, formatVatNumber } from './tax-identity';

describe('tax identity', () => {
  it.each([
    ['123456789', '123-456-789'],
    ['123 456 789', '123-456-789'],
    [' 123-456-789 ', '123-456-789'],
    ['P051234567X', 'P051234567X'],
    ['', null],
    [undefined, null],
  ])('formats the tax number %p as %p', (value, expected) => {
    expect(formatTaxNumber(value)).toBe(expected);
  });

  it('formats the VAT number in upper case', () => {
    expect(formatVatNumber(' 40-012345-a ')).toBe('40-012345-A');
    expect(formatVatNumber('')).toBeNull();
  });
});

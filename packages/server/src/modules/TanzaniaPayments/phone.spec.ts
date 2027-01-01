import { normalizeTanzanianPhone, suggestMobileNetwork } from './phone';

describe('Tanzanian phone numbers', () => {
  it.each([
    ['0712345678', '255712345678'],
    ['+255 712 345 678', '255712345678'],
    ['712-345-678', '255712345678'],
    ['00255612345678', '255612345678'],
    ['0812345678', null],
    ['+254712345678', null],
    ['071234567', null],
    ['', null],
  ])('normalizes %p to %p', (value, expected) => {
    expect(normalizeTanzanianPhone(value)).toBe(expected);
  });

  it.each([
    ['255754000000', 'M-Pesa'],
    ['255712000000', 'Mixx by Yas'],
    ['255784000000', 'Airtel Money'],
    ['255622000000', 'HaloPesa'],
    ['255732000000', null],
  ])('suggests the network of %p', (phone, network) => {
    expect(suggestMobileNetwork(phone)).toBe(network);
  });
});

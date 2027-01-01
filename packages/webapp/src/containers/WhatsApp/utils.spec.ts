import { getWhatsAppPhone, getWhatsAppUrl, isPublicHost } from './utils';

describe('WhatsApp links', () => {
  it.each([
    ['0712 345 678', '255712345678'],
    ['712345678', '255712345678'],
    ['+255 712-345-678', '255712345678'],
    ['00255712345678', '255712345678'],
    ['255712345678', '255712345678'],
    ['+44 7700 900123', '447700900123'],
    ['022 211 1234', ''],
    ['', ''],
    [null, ''],
  ])('reads %s as %s', (phone, expected) => {
    expect(getWhatsAppPhone(phone)).toBe(expected);
  });

  it('fills in the message', () => {
    expect(getWhatsAppUrl('0712345678', 'Invoice #1 & more')).toBe(
      'https://wa.me/255712345678?text=Invoice%20%231%20%26%20more',
    );
  });

  it.each([
    ['localhost', false],
    ['192.168.1.20', false],
    ['172.20.0.3', false],
    ['books.example.co.tz', true],
  ])('tells whether %s is public', (host, expected) => {
    expect(isPublicHost(host)).toBe(expected);
  });
});

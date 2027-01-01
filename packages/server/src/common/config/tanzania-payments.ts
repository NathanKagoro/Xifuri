import { registerAs } from '@nestjs/config';

export default registerAs('tanzaniaPayments', () => ({
  // Encrypts the payment gateway keys. Derived from APP_JWT_SECRET when empty.
  encryptionKey: process.env.PAYMENT_GATEWAYS_ENCRYPTION_KEY || '',
}));

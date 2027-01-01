import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GatewayCredentials } from './TanzaniaPayments.types';

const ALGORITHM = 'aes-256-gcm';
const HKDF_INFO = 'tanzania-payments:credentials:v1';

/** Encrypts the payment gateway keys before they are stored. */
@Injectable()
export class GatewayCredentialsCryptoService {
  constructor(private readonly configService: ConfigService) {}

  /** Encrypts the given credentials. */
  public encrypt(credentials: GatewayCredentials): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv(ALGORITHM, this.getKey(), iv);
    const content = Buffer.concat([
      cipher.update(JSON.stringify(credentials), 'utf8'),
      cipher.final(),
    ]);
    return [iv, cipher.getAuthTag(), content]
      .map((part) => part.toString('base64url'))
      .join(':');
  }

  /** Decrypts credentials produced by `encrypt`. */
  public decrypt(value: string): GatewayCredentials {
    const [iv, tag, content] = value
      .split(':')
      .map((part) => Buffer.from(part, 'base64url'));
    const decipher = createDecipheriv(ALGORITHM, this.getKey(), iv);
    decipher.setAuthTag(tag);

    return JSON.parse(
      Buffer.concat([decipher.update(content), decipher.final()]).toString(
        'utf8',
      ),
    );
  }

  /** Derives the encryption key. */
  private getKey(): Buffer {
    const material =
      this.configService.get<string>('tanzaniaPayments.encryptionKey') ||
      this.configService.get<string>('jwt.secret');

    if (!material) {
      throw new Error('No key is configured to encrypt the gateway keys.');
    }
    return Buffer.from(
      hkdfSync('sha256', material, Buffer.alloc(0), HKDF_INFO, 32),
    );
  }
}

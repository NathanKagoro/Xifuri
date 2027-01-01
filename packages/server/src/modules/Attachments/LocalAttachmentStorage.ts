import { createHmac, hkdfSync, randomUUID, timingSafeEqual } from 'crypto';
import { createWriteStream } from 'fs';
import { mkdir, readFile, rm, stat } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { pipeline } from 'stream/promises';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClsService } from 'nestjs-cls';
import type { Request } from 'express';
import type { StorageEngine } from 'multer';

const KEY_PATTERN = /^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/;
const LINK_LIFETIME = 5 * 60 * 1000;

interface FileLink {
  key: string;
  name: string;
  type: string;
  expires: number;
}

/**
 * Keeps the attachments in a folder of the server, for installs that have no
 * S3 storage, such as an office computer.
 */
@Injectable()
export class LocalAttachmentStorage implements StorageEngine {
  constructor(
    private readonly configService: ConfigService,
    private readonly cls: ClsService,
  ) {}

  /** Whether the attachments are kept on this server instead of S3. */
  get isEnabled(): boolean {
    return this.configService.get<string>('attachments.storage') === 'local';
  }

  /** Saves an uploaded file (called by multer). */
  _handleFile(
    _req: Request,
    file: Express.Multer.File,
    callback: (error?: any, info?: Partial<Express.Multer.File>) => void,
  ) {
    this.save(file).then(
      (info) => callback(null, info as Partial<Express.Multer.File>),
      callback,
    );
  }

  /** Removes a file whose upload failed (called by multer). */
  _removeFile(
    _req: Request,
    file: Express.Multer.File & { key?: string },
    callback: (error: Error | null) => void,
  ) {
    if (!file.key) return callback(null);
    this.delete(file.key).then(() => callback(null), callback);
  }

  /** Reads the given file. */
  async read(key: string): Promise<Buffer> {
    try {
      return await readFile(this.getPath(key));
    } catch {
      throw new NotFoundException('The file is not found.');
    }
  }

  /** Deletes the given file. */
  async delete(key: string): Promise<void> {
    await rm(this.getPath(key), { force: true });
  }

  /** Creates a link that opens the file for a few minutes. */
  createLink(key: string, name?: string, type?: string): string {
    const link: FileLink = {
      key,
      name: name || 'file',
      type: type || 'application/octet-stream',
      expires: Date.now() + LINK_LIFETIME,
    };
    const content = Buffer.from(JSON.stringify(link)).toString('base64url');
    const baseUrl = (
      this.configService.get<string>('app.baseUrl') || ''
    ).replace(/\/+$/, '');

    return `${baseUrl}/api/attachment-files/${content}.${this.sign(content)}`;
  }

  /**
   * The computers of an office reach this server by different addresses, so
   * their browsers get the link without the address.
   */
  toBrowserLink(link: string): string {
    return this.configService.get('office.enabled')
      ? link.replace(/^https?:\/\/[^/]+/, '')
      : link;
  }

  /** Reads a link made by `createLink`. */
  readLink(token: string): FileLink {
    const [content = '', signature = ''] = token.split('.');
    const expected = Buffer.from(this.sign(content));
    const given = Buffer.from(signature);

    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new NotFoundException('The link is not valid.');
    }
    const link: FileLink = JSON.parse(
      Buffer.from(content, 'base64url').toString('utf8'),
    );
    if (link.expires < Date.now()) {
      throw new NotFoundException('The link has expired.');
    }
    return link;
  }

  /** Writes the uploaded file to the folder of its organization. */
  private async save(file: Express.Multer.File) {
    const organizationId = this.cls.get<string>('organizationId');
    if (!organizationId) {
      throw new Error('Tenant context required for upload.');
    }
    const key = `${organizationId}/${randomUUID()}`;
    const path = this.getPath(key);

    await mkdir(dirname(path), { recursive: true });
    await pipeline(file.stream, createWriteStream(path, { flags: 'wx' }));

    return { key, size: (await stat(path)).size };
  }

  private getPath(key: string): string {
    if (!KEY_PATTERN.test(key)) {
      throw new NotFoundException('The file is not found.');
    }
    return join(
      resolve(this.configService.get<string>('attachments.localPath')),
      key,
    );
  }

  private sign(content: string): string {
    const secret = this.configService.get<string>('jwt.secret');
    if (!secret) {
      throw new Error('No secret is configured to sign the file links.');
    }
    const key = hkdfSync(
      'sha256',
      secret,
      Buffer.alloc(0),
      'attachments:links:v1',
      32,
    );
    return createHmac('sha256', Buffer.from(key))
      .update(content)
      .digest('base64url');
  }
}

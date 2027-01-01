import { createReadStream, existsSync, ReadStream } from 'fs';
import { readdir, readFile, rename, stat, writeFile } from 'fs/promises';
import { hostname, networkInterfaces } from 'os';
import { basename, join } from 'path';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const BACKUP_PATTERN = /^xifuri-backup-[\d-]+\.tar\.gz$/;

export interface OfficeBackup {
  name: string;
  size: number;
  createdAt: Date;
}

/**
 * The folder that is shared with the launcher of the office computer. The
 * launcher makes the backups and restarts the server when it is asked to.
 */
@Injectable()
export class OfficeFilesService {
  constructor(private readonly configService: ConfigService) {}

  get isEnabled(): boolean {
    return !!this.configService.get('office.enabled');
  }

  /** The addresses that other computers of the office can open. */
  getAddresses(): string[] {
    const port = this.configService.get<number>('office.port');

    const addresses = Object.values(networkInterfaces())
      .flat()
      .filter((address) => address?.family === 'IPv4' && !address.internal)
      .filter(({ address }) => !address.startsWith('169.254.'))
      .map(({ address }) => address);

    // Windows computers find each other by name too, which stays the same
    // when the router gives this computer another number.
    const names =
      addresses.length > 0 && process.platform === 'win32' ? [hostname()] : [];

    return [...addresses, ...names].map(
      (address) => `http://${address}${port === 80 ? '' : `:${port}`}`,
    );
  }

  async getBackups(): Promise<OfficeBackup[]> {
    const names = existsSync(this.getPath('backups'))
      ? (await readdir(this.getPath('backups'))).filter((name) =>
          BACKUP_PATTERN.test(name),
        )
      : [];
    const backups = await Promise.all(
      names.map(async (name) => {
        const file = await stat(this.getPath('backups', name));
        return { name, size: file.size, createdAt: file.mtime };
      }),
    );
    return backups.sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }

  openBackup(name: string): ReadStream {
    const path = this.getPath('backups', basename(name));

    if (!BACKUP_PATTERN.test(name) || !existsSync(path)) {
      throw new NotFoundException('The backup is not found.');
    }
    return createReadStream(path);
  }

  /** The folder of the backups. */
  getBackupFolder(): string {
    return this.getPath('backups');
  }

  /** Whether the launcher is still working on a request. */
  isRequested(request: 'backup' | 'restart'): boolean {
    return existsSync(this.getPath('requests', request));
  }

  /** Asks the launcher to do something. */
  async request(request: 'backup' | 'restart'): Promise<void> {
    await writeFile(this.getPath('requests', request), '');
  }

  /** Why the last backup failed, when it did. */
  async getBackupError(): Promise<string | null> {
    try {
      return (
        (await readFile(this.getPath('backup-error.txt'), 'utf8')).trim() ||
        null
      );
    } catch {
      return null;
    }
  }

  async readMail(): Promise<Record<string, any>> {
    try {
      return JSON.parse(await readFile(this.getPath('mail.json'), 'utf8'));
    } catch {
      return {};
    }
  }

  async writeMail(mail: Record<string, any>): Promise<void> {
    const path = this.getPath('mail.json');

    await writeFile(`${path}.new`, JSON.stringify(mail, null, 2), {
      mode: 0o600,
    });
    await rename(`${path}.new`, path);
  }

  private getPath(...parts: string[]): string {
    const dataDir = this.configService.get<string>('office.dataDir');
    if (!this.isEnabled || !dataDir) {
      throw new NotFoundException();
    }
    return join(dataDir, ...parts);
  }
}

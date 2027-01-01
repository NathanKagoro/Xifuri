import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';
import { saveConfig, writePrivate } from './config.js';
import { dumpDatabases, loadDatabases } from './database.js';
import { inData, programs } from './paths.js';
import { log, run } from './processes.js';

const PATTERN = /^damana-backup-[\d-]+\.tar\.gz$/;
const KEEP = 30;
const DAY = 24 * 60 * 60 * 1000;

const listBackups = async () =>
  (await readdir(inData('backups')))
    .filter((name) => PATTERN.test(name))
    .sort();

const getName = (date = new Date()) => {
  const pad = (value) => String(value).padStart(2, '0');
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()];

  return `damana-backup-${day.map(pad).join('-')}-${time.map(pad).join('')}.tar.gz`;
};

const withFolder = async (work) => {
  const folder = await mkdtemp(inData('tmp', 'backup-'));
  try {
    return await work(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};

/** Puts the books, the files and the keys in one file. */
export const createBackup = (config) =>
  withFolder(async (folder) => {
    try {
      await dumpDatabases(createWriteStream(join(folder, 'books.sql')));
      await cp(inData('attachments'), join(folder, 'attachments'), {
        recursive: true,
      });
      await writeFile(
        join(folder, 'keys.json'),
        JSON.stringify({
          jwtSecret: config.jwtSecret,
          paymentsKey: config.paymentsKey,
        }),
      );
      if (existsSync(inData('mail.json'))) {
        await cp(inData('mail.json'), join(folder, 'mail.json'));
      }
      const name = getName();
      const file = inData('backups', name);

      await run(programs.tar(), ['-czf', `${file}.part`, '-C', folder, '.']);
      await rename(`${file}.part`, file);
      await rm(inData('backup-error.txt'), { force: true });
      log(`Made the backup ${name}.`);

      const old = (await listBackups()).slice(0, -KEEP);
      await Promise.all(old.map((name) => rm(inData('backups', name))));

      return file;
    } catch (error) {
      await writeFile(inData('backup-error.txt'), error.message);
      throw error;
    }
  });

/** Whether the last backup is from before today. */
export const isBackupDue = async () => {
  const last = (await listBackups()).at(-1);
  if (!last) return true;

  const { mtimeMs } = await stat(inData('backups', last));
  return Date.now() - mtimeMs > DAY;
};

/** Checks a backup, before anything is replaced. */
const openBackup = async (file, folder) => {
  const names = (await run(programs.tar(), ['-tzf', file]))
    .split(/\r?\n/)
    .filter(Boolean)
    .map((name) => name.replace(/^\.\//, ''));

  if (!names.includes('books.sql') || !names.includes('keys.json')) {
    throw new Error('This file is not a Damana Accounting backup.');
  }
  if (names.some((name) => /(^|[\\/])\.\.([\\/]|$)|^[\\/]|^\w:/.test(name))) {
    throw new Error('This backup holds unsafe file names.');
  }
  await run(programs.tar(), ['-xzf', file, '-C', folder]);
  return JSON.parse(await readFile(join(folder, 'keys.json'), 'utf8'));
};

/** Replaces the books and files with the ones of a backup. */
export const restoreBackup = (config, file) =>
  withFolder(async (folder) => {
    const keys = await openBackup(file, folder);

    // The current books stay in a backup too, in case of the wrong file.
    await createBackup(config);
    await loadDatabases(createReadStream(join(folder, 'books.sql')));

    const isSafeKey = (key) => /^[\da-f]{64}$/.test(key);
    if (isSafeKey(keys.jwtSecret)) config.jwtSecret = keys.jwtSecret;
    if (isSafeKey(keys.paymentsKey)) config.paymentsKey = keys.paymentsKey;
    await saveConfig(config);

    await rm(inData('attachments'), { recursive: true, force: true });
    await mkdir(inData('attachments'), { recursive: true });
    await cp(join(folder, 'attachments'), inData('attachments'), {
      recursive: true,
    });
    if (existsSync(join(folder, 'mail.json'))) {
      await writePrivate(
        inData('mail.json'),
        await readFile(join(folder, 'mail.json'), 'utf8'),
      );
    }
    log(`Restored ${file}.`);
  });

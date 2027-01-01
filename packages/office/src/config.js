import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { inData } from './paths.js';

const CONFIG = 'config.json';
const secret = () => randomBytes(32).toString('hex');

/** Writes a file that holds secrets, never leaving a half written one. */
export const writePrivate = async (path, content) => {
  await writeFile(`${path}.new`, content, { mode: 0o600 });
  await rename(`${path}.new`, path);
};

export const saveConfig = (config) =>
  writePrivate(inData(CONFIG), JSON.stringify(config, null, 2));

/** Reads the settings of this computer. Makes them on the first start. */
export const loadConfig = async () => {
  for (const folder of [
    '',
    'logs',
    'backups',
    'requests',
    'attachments',
    'redis',
    'tmp',
  ]) {
    mkdirSync(inData(folder), { recursive: true });
  }
  if (existsSync(inData(CONFIG))) {
    return JSON.parse(readFileSync(inData(CONFIG), 'utf8'));
  }
  const config = {
    port: Number(process.env.XIFURI_PORT) || 8080,
    databasePort: Number(process.env.XIFURI_DATABASE_PORT) || 33806,
    redisPort: Number(process.env.XIFURI_REDIS_PORT) || 33679,
    databasePassword: secret(),
    redisPassword: secret(),
    jwtSecret: secret(),
    paymentsKey: secret(),
  };
  await saveConfig(config);
  return config;
};

export const readMail = () => {
  try {
    return JSON.parse(readFileSync(inData('mail.json'), 'utf8'));
  } catch {
    return {};
  }
};

/** The address of this computer in the office network. */
export const getAddress = (port) => {
  const network = Object.values(networkInterfaces())
    .flat()
    .find(
      ({ family, internal, address }) =>
        family === 'IPv4' && !internal && !address.startsWith('169.254.'),
    );
  return `http://${network?.address ?? 'localhost'}${port === 80 ? '' : `:${port}`}`;
};

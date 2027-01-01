import { existsSync } from 'node:fs';
import { connect } from 'node:net';
import { setTimeout as wait } from 'node:timers/promises';
import { rm, writeFile } from 'node:fs/promises';
import { inData, isWindows, programs } from './paths.js';
import { writePrivate } from './config.js';
import {
  isPortOpen,
  log,
  run,
  startProgram,
  waitForEnd,
  waitUntil,
} from './processes.js';

const USER = 'xifuri';
export const SYSTEM_DATABASE = 'xifuri_system';
export const COMPANY_PREFIX = 'xifuri_company_';

const files = {
  data: () => inData('database'),
  // Exists until the first setup is finished.
  unfinished: () => inData('database-unfinished'),
  login: () => inData('database-login.cnf'),
  setup: () => inData('database-setup.sql'),
};

/** The option files of MariaDB read "\" as an escape. */
const forOptionFile = (path) => path.replaceAll('\\', '/');

/** The password goes in a private file, since others can read arguments. */
const withLogin = (args) => [`--defaults-extra-file=${files.login()}`, ...args];

const query = (sql) =>
  run(
    programs.databaseClient(),
    withLogin(['--batch', '--skip-column-names', `--execute=${sql}`]),
  );

/**
 * Ends the program that an earlier run left behind, as when the launcher was
 * ended by force. Only our own accepts the password.
 */
const freePort = async (port, shutDown) => {
  if (!(await isPortOpen(port))) return;
  log(`Ending the earlier program on port ${port}.`);
  try {
    await shutDown();
    await waitUntil(async () => !(await isPortOpen(port)), null, 60000);
    // The files are free a moment after the port.
    await wait(2000);
  } catch {
    throw new Error(`Another program uses port ${port}. Restart the computer.`);
  }
};

const createDataFolder = async () => {
  if (existsSync(files.data())) {
    if (!existsSync(files.unfinished())) return false;
    // Only a first setup that never finished. It holds no books yet.
    await rm(files.data(), { recursive: true, force: true });
  }
  log('Creating the database.');
  await writeFile(files.unfinished(), '');
  await run(
    programs.databaseSetup(),
    isWindows
      ? [`--datadir=${files.data()}`]
      : [
          '--no-defaults',
          `--datadir=${files.data()}`,
          '--auth-root-authentication-method=normal',
          '--skip-test-db',
        ],
  );
  return true;
};

export const startDatabase = async (config) => {
  await writePrivate(
    files.login(),
    [
      '[client]',
      'host=127.0.0.1',
      'protocol=tcp',
      `port=${config.databasePort}`,
      `user=${USER}`,
      `password=${config.databasePassword}`,
      '',
    ].join('\n'),
  );
  await freePort(config.databasePort, () => query('SHUTDOWN'));
  const isNew = await createDataFolder();

  if (isNew) {
    await writePrivate(
      files.setup(),
      [
        `CREATE OR REPLACE USER '${USER}'@'127.0.0.1' IDENTIFIED BY '${config.databasePassword}';`,
        `GRANT ALL PRIVILEGES ON *.* TO '${USER}'@'127.0.0.1';`,
        `ALTER USER 'root'@'localhost' IDENTIFIED BY '${config.databasePassword}';`,
        `CREATE DATABASE IF NOT EXISTS ${SYSTEM_DATABASE} CHARACTER SET utf8 COLLATE utf8_general_ci;`,
        '',
      ].join('\n'),
    );
  }
  const program = startProgram('database', programs.database(), [
    '--no-defaults',
    `--datadir=${forOptionFile(files.data())}`,
    `--port=${config.databasePort}`,
    '--bind-address=127.0.0.1',
    '--skip-name-resolve',
    '--max-allowed-packet=256M',
    '--innodb-buffer-pool-size=256M',
    // Keeps the names as they are written, so a backup also opens on Linux.
    ...(isWindows
      ? ['--console', '--lower-case-table-names=2']
      : [`--socket=${inData('database.sock')}`]),
    ...(isNew ? [`--init-file=${forOptionFile(files.setup())}`] : []),
  ]);
  await waitUntil(
    () =>
      query('SELECT 1').then(
        () => true,
        () => false,
      ),
    program,
  );
  await rm(files.setup(), { force: true });
  await rm(files.unfinished(), { force: true });

  return program;
};

export const stopDatabase = async (program) => {
  if (!program?.isRunning()) return;
  await query('SHUTDOWN').catch((error) => log(error.message));
  await waitForEnd(program, 60000);
};

const listDatabases = async () =>
  (await query('SHOW DATABASES'))
    .split(/\r?\n/)
    .filter(
      (name) => name === SYSTEM_DATABASE || name.startsWith(COMPANY_PREFIX),
    );

/** Writes all the books to one file, as they are at this moment. */
export const dumpDatabases = async (output) =>
  run(
    programs.databaseDump(),
    withLogin([
      '--single-transaction',
      '--quick',
      '--hex-blob',
      '--routines',
      '--triggers',
      '--default-character-set=utf8mb4',
      '--databases',
      ...(await listDatabases()),
    ]),
    { output },
  );

/** Replaces all the books with the ones of a dump. */
export const loadDatabases = async (input) => {
  for (const name of await listDatabases()) {
    await query(`DROP DATABASE \`${name}\``);
  }
  await run(
    programs.databaseClient(),
    withLogin(['--default-character-set=utf8mb4']),
    { input },
  );
  if (!(await listDatabases()).includes(SYSTEM_DATABASE)) {
    throw new Error('The backup has no books in it.');
  }
};

/** Redis writes its last jobs to the disk before it ends. */
const shutDownRedis = (config) =>
  new Promise((resolve) => {
    const socket = connect({ port: config.redisPort, host: '127.0.0.1' });
    socket.on('error', resolve);
    socket.on('close', resolve);
    socket.resume();
    socket.write(`AUTH ${config.redisPassword}\r\nSHUTDOWN SAVE\r\n`);
    socket.setTimeout(5000, () => socket.destroy());
  });

export const startRedis = async (config) => {
  const settings = inData('redis.conf');

  await freePort(config.redisPort, () => shutDownRedis(config));

  await writePrivate(
    settings,
    [
      'bind 127.0.0.1',
      `port ${config.redisPort}`,
      `requirepass ${config.redisPassword}`,
      'maxmemory-policy noeviction',
      'save 60 1',
      '',
    ].join('\n'),
  );
  // The Windows version misreads full paths, so it runs in its folders.
  const program = startProgram('redis', programs.redis(), ['../redis.conf'], {
    cwd: inData('redis'),
  });
  await waitUntil(() => isPortOpen(config.redisPort), program, 60000);
  return program;
};

export const stopRedis = async (program, config) => {
  if (!program?.isRunning()) return;
  await shutDownRedis(config);
  await waitForEnd(program);
};

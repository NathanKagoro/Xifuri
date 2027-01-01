import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { loadConfig } from './config.js';
import { inData } from './paths.js';
import { runServerCommand } from './server.js';
import { supervise } from './supervisor.js';

const isRunning = async () => {
  try {
    process.kill(Number(await readFile(inData('running'), 'utf8')), 0);
    return true;
  } catch (error) {
    // It runs, as another user.
    return error.code === 'EPERM';
  }
};

/** Asks the running app to do something, and waits until it did. */
const ask = async (request, content = '') => {
  if (!(await isRunning()))
    throw new Error('Damana Accounting is not running.');
  const path = inData('requests', request);

  await writeFile(path, content);
  while (existsSync(path) && (await isRunning())) await wait(500);
};

const question = async (text) => {
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return (await input.question(text)).trim();
  } finally {
    input.close();
  }
};

const commands = {
  start: supervise,
  stop: async () => {
    if (!(await isRunning())) return;
    await ask('stop');
    while (await isRunning()) await wait(500);
  },
  backup: async () => {
    await ask('backup');
    const error = await readFile(inData('backup-error.txt'), 'utf8').catch(
      () => '',
    );
    if (error) throw new Error(error);
    console.log(`The backup is in ${inData('backups')}`);
  },
  restore: async (given) => {
    const file = resolve(
      given || (await question('Backup file to restore: ')).replace(/"/g, ''),
    );
    if (!existsSync(file)) throw new Error(`${file} does not exist.`);

    if (!given) {
      const answer = await question(
        'This replaces everything in the app with the backup. Type YES: ',
      );
      if (answer !== 'YES') return;
    }
    await rm(inData('restore-result.txt'), { force: true });
    await ask('restore', file);

    const result = await readFile(inData('restore-result.txt'), 'utf8');
    if (result !== 'ok') throw new Error(result);
    console.log('The backup is restored.');
  },
  'reset-password': async (given) => {
    const email = given || (await question('Email of the user: '));
    const password =
      process.env.OFFICE_NEW_PASSWORD ||
      (await question('New password (8 letters or more): '));

    console.log(
      (
        await runServerCommand(
          await loadConfig(),
          ['users:password:set', '--email', email],
          { NEW_PASSWORD: password },
        )
      ).trim(),
    );
  },
};

const [name = 'start', ...args] = process.argv.slice(2);

try {
  if (!commands[name]) {
    throw new Error(`Commands: ${Object.keys(commands).join(', ')}`);
  }
  await commands[name](...args);
  process.exit(0);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
